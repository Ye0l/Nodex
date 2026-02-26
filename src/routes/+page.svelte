<script lang="ts">
	import { onMount } from 'svelte';
	import Canvas from '$lib/components/Canvas.svelte';
	import Node from '$lib/components/Node.svelte';
	import NodeEditor from '$lib/components/NodeEditor.svelte';
	import Help from '$lib/components/Help.svelte';
	import Sidebar from '$lib/components/Sidebar.svelte';
	import BottomInput from '$lib/components/BottomInput.svelte';

	type CanvasInfo = { id: string; name: string };
	type Note = { id: string; x: number; y: number; text: string; width?: number; height?: number };
	type PortPosition = 'top' | 'right' | 'bottom' | 'left';
	type ManualConnection = {
		id: string;
		source_node_id: string;
		source_port: PortPosition;
		target_node_id: string;
		target_port: PortPosition;
	};

	let canvases = $state<CanvasInfo[]>([]);
	let activeCanvasId = $state<string | null>(null);
	let notes = $state<Note[]>([]);
	
	let isEditing = $state(false);
	let editTargetX = $state(0);
	let editTargetY = $state(0);
	let editTargetId = $state<string | null>(null);
	let editInitialText = $state('');

	// 연결선 관련 상태
	let enableAutoLink = $state(true); // 마크다운 기반 [[]] 연결선 토글 옵션
	let manualConns = $state<ManualConnection[]>([]);
	
	// 드래그 중인 포트 임시 연결선
	let isConnecting = $state(false);
	let connStartNodeId = $state<string | null>(null);
	let connStartPort = $state<PortPosition | null>(null);
	let connCurrentX = $state(0);
	let connCurrentY = $state(0);

	// Canvas 상태 바인딩
	let canvasScale = $state(1);
	let canvasPanX = $state(0);
	let canvasPanY = $state(0);

	onMount(async () => {
		await loadCanvases();
	});

	async function loadCanvases() {
		try {
			const res = await fetch('/api/canvases');
			if (res.ok) {
				canvases = await res.json();
				if (canvases.length > 0 && !activeCanvasId) {
					activeCanvasId = canvases[0].id;
					await loadNotes(activeCanvasId);
				}
			}
		} catch (e) {
			console.error('Failed to load canvases', e);
		}
	}

	async function loadNotes(canvasId: string) {
		try {
			const res = await fetch(`/api/nodes?canvas_id=${canvasId}`);
			if (res.ok) {
				const data = await res.json();
				notes = data.map((n: any) => ({
					id: n.id,
					x: n.x,
					y: n.y,
					text: n.content
				}));
			}

			// 수동 연결선 목록 조회
			const cRes = await fetch(`/api/connections?canvas_id=${canvasId}`);
			if (cRes.ok) {
				manualConns = await cRes.json();
			}
		} catch (e) {
			console.error('Failed to load notes or connections', e);
		}
	}

	async function handleSelectCanvas(id: string) {
		activeCanvasId = id;
		await loadNotes(id);
	}

	async function handleCreateCanvas(name: string) {
		const res = await fetch('/api/canvases', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ name })
		});
		if (res.ok) {
			const newCanvas = await res.json();
			canvases = [newCanvas, ...canvases];
			await handleSelectCanvas(newCanvas.id);
		}
	}

	async function handleDeleteCanvas(id: string) {
		const res = await fetch(`/api/canvases/${id}`, { method: 'DELETE' });
		if (res.ok) {
			canvases = canvases.filter(c => c.id !== id);
			if (activeCanvasId === id) {
				activeCanvasId = canvases.length > 0 ? canvases[0].id : null;
				if (activeCanvasId) await loadNotes(activeCanvasId);
				else notes = [];
			}
		}
	}

	// 캔버스 중앙 계산을 위해 뷰포트 대비 스케일 로직은 일단 고정값으로 시뮬레이션
	function handleBottomInputSave(text: string) {
		// 화면의 중앙 좌표를 원함 (캔버스 로직상 중앙)
		// pan과 scale 상태를 구해야 정확하지만, 쉽게 임의의 위치(0,0 혹은 임의 마진) 설정
		handleSaveNote(text, 100, 100); 
	}

	// 캔버스 더블클릭 -> 새 노트 생성 모드
	function handleDoubleClick(x: number, y: number) {
		if (!activeCanvasId) return;
		editTargetX = x;
		editTargetY = y;
		editTargetId = null;
		editInitialText = '';
		isEditing = true;
	}

	// 노드 텍스트 저장(생성 OR 수정)
	async function handleSaveNote(text: string, x: number, y: number) {
		if (!activeCanvasId) return;
		
		isEditing = false;
		
		if (editTargetId) {
			// 수정
			const res = await fetch(`/api/nodes/${editTargetId}`, {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ content: text, x, y })
			});
			if (res.ok) {
				const updated = await res.json();
				const note = notes.find(n => n.id === updated.id);
				if (note) {
					note.text = updated.content;
					note.x = updated.x;
					note.y = updated.y;
				}
			}
		} else {
			// 생성
			const res = await fetch('/api/nodes', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ canvas_id: activeCanvasId, content: text, x, y })
			});
			if (res.ok) {
				const newNote = await res.json();
				notes = [...notes, {
					id: newNote.id,
					x: newNote.x,
					y: newNote.y,
					text: newNote.content
				}];
			}
		}
	}

	function handleCancelEdit() {
		isEditing = false;
	}

	// 노드 드래그 앤 드롭 완료
	async function handleNodeMove(id: string, newX: number, newY: number) {
		const note = notes.find((n) => n.id === id);
		if (note) {
			note.x = newX;
			note.y = newY;
			
			// DB 업데이트
			fetch(`/api/nodes/${id}`, {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ x: newX, y: newY })
			});
		}
	}
	
	// 노드 편집 트리거
	function handleNodeEdit(id: string, currentText: string, x: number, y: number) {
		editTargetId = id;
		editInitialText = currentText;
		editTargetX = x;
		editTargetY = y;
		isEditing = true;
	}

	// 노드 사이즈 업데이트 수신
	function handleNodeResize(id: string, width: number, height: number) {
		const note = notes.find((n) => n.id === id);
		if (note) {
			note.width = width;
			note.height = height;
		}
	}

	// 자동 연결선(마크다운 기반) 계산
	const autoConnections = $derived.by(() => {
		if (!enableAutoLink) return [];
		const lines: { path: string; key: string }[] = [];
		const regex = /\[\[(.*?)\]\]/g;
		
		for (const source of notes) {
			const textToSearch = source.text;
			const sourceX = source.x;
			const sourceY = source.y;

			regex.lastIndex = 0;
			let match;
			while ((match = regex.exec(textToSearch)) !== null) {
				const targetText = match[1]?.trim().toLowerCase();
				if (!targetText) continue;

				const target = notes.find(n => n.id !== source.id && n.text.toLowerCase().includes(targetText));
				if (target) {
					const sourceWidth = source.width || 250;
					const sourceHeight = source.height || 120;
					const targetWidth = target.width || 250;
					const targetHeight = target.height || 120;

					const cx1 = sourceX + sourceWidth / 2;
					const cy1 = sourceY + sourceHeight / 2;
					const cx2 = target.x + targetWidth / 2;
					const cy2 = target.y + targetHeight / 2;
					
					const dx = cx2 - cx1;
					const dy = cy2 - cy1;
					let pathDefinition;
					if (Math.abs(dx) > Math.abs(dy)) {
						pathDefinition = `M ${cx1} ${cy1} C ${cx1 + dx/2} ${cy1}, ${cx2 - dx/2} ${cy2}, ${cx2} ${cy2}`;
					} else {
						pathDefinition = `M ${cx1} ${cy1} C ${cx1} ${cy1 + dy/2}, ${cx2} ${cy2 - dy/2}, ${cx2} ${cy2}`;
					}

					lines.push({
						path: pathDefinition,
						key: `auto-${source.id}-${target.id}`
					});
				}
			}
		}
		return lines;
	});

	// 포트 렌더링용 헬퍼 계산 함수
	function getPortCoords(node: Note, port: PortPosition) {
		const w = node.width || 250;
		const h = node.height || 120;
		
		switch (port) {
			case 'top': return { x: node.x + w / 2, y: node.y };
			case 'bottom': return { x: node.x + w / 2, y: node.y + h };
			case 'left': return { x: node.x, y: node.y + h / 2 };
			case 'right': return { x: node.x + w, y: node.y + h / 2 };
			default: return { x: node.x, y: node.y };
		}
	}

	// S-Curve 헬퍼 함수 (두 점과 포트 방향을 기반으로 베지어 곡선 생성)
	function createSCurve(x1: number, y1: number, p1: PortPosition, x2: number, y2: number, p2: PortPosition | null) {
		const offset1 = { x: p1 === 'right' ? 50 : p1 === 'left' ? -50 : 0, y: p1 === 'bottom' ? 50 : p1 === 'top' ? -50 : 0 };
		// p2가 null인 임시 선 상태면 적당히 그린다
		const offset2 = p2 ? { x: p2 === 'right' ? 50 : p2 === 'left' ? -50 : 0, y: p2 === 'bottom' ? 50 : p2 === 'top' ? -50 : 0 } : { x: 0, y: 0 };
		
		const cp1x = x1 + offset1.x;
		const cp1y = y1 + offset1.y;
		const cp2x = x2 + offset2.x;
		const cp2y = y2 + offset2.y;

		return `M ${x1} ${y1} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${x2} ${y2}`;
	}

	// 수동 연결선 렌더링
	const manualConnectionsPaths = $derived.by(() => {
		const result: { id: string; path: string }[] = [];
		for (const conn of manualConns) {
			const source = notes.find(n => n.id === conn.source_node_id);
			const target = notes.find(n => n.id === conn.target_node_id);
			if (source && target) {
				const p1 = getPortCoords(source, conn.source_port);
				const p2 = getPortCoords(target, conn.target_port);
				result.push({
					id: conn.id,
					path: createSCurve(p1.x, p1.y, conn.source_port, p2.x, p2.y, conn.target_port)
				});
			}
		}
		return result;
	});

	// 드래그 중인 임시 선
	const tempConnectionPath = $derived.by(() => {
		if (!isConnecting || !connStartNodeId || !connStartPort) return null;
		const source = notes.find(n => n.id === connStartNodeId);
		if (!source) return null;
		
		const p1 = getPortCoords(source, connStartPort);
		return createSCurve(p1.x, p1.y, connStartPort, connCurrentX, connCurrentY, null);
	});

	// 포트 이벤트 핸들러
	function handlePortDown(e: PointerEvent, nodeId: string, port: PortPosition) {
		isConnecting = true;
		connStartNodeId = nodeId;
		connStartPort = port;
		
		const rect = document.querySelector('.main-content')?.getBoundingClientRect();
		if (rect) {
			const cursorX = e.clientX - rect.left;
			const cursorY = e.clientY - rect.top;
			connCurrentX = (cursorX - canvasPanX) / canvasScale;
			connCurrentY = (cursorY - canvasPanY) / canvasScale;
		}
		
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
	}

	// Canvas 내부에서의 드래그 마우스 추적 (간편화)
	function handleCanvasPointerMove(e: PointerEvent) {
		if (isConnecting) {
			const rect = document.querySelector('.main-content')?.getBoundingClientRect();
			if (rect) {
				const cursorX = e.clientX - rect.left;
				const cursorY = e.clientY - rect.top;
				connCurrentX = (cursorX - canvasPanX) / canvasScale;
				connCurrentY = (cursorY - canvasPanY) / canvasScale;
			}
		}
	}

	async function handleCanvasPointerUp(e: PointerEvent) {
		if (isConnecting && connStartNodeId) {
			isConnecting = false;

			const targetEl = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement;
			if (targetEl && targetEl.classList.contains('port')) {
				const targetNodeId = targetEl.dataset.nodeid;
				const targetPort = targetEl.dataset.port as PortPosition;
				
				if (targetNodeId && targetNodeId !== connStartNodeId && connStartPort && targetPort) {
					// 수동 연결선 생성 요청
					const newConn = {
						canvas_id: activeCanvasId,
						source_node_id: connStartNodeId,
						source_port: connStartPort,
						target_node_id: targetNodeId,
						target_port: targetPort
					};
					
					const res = await fetch('/api/connections', {
						method: 'POST',
						headers: { 'Content-Type': 'application/json' },
						body: JSON.stringify(newConn)
					});
					if (res.ok) {
						const created = await res.json();
						manualConns = [...manualConns, created];
					}
				}
			}
			
			connStartNodeId = null;
			connStartPort = null;
		}
	}

	async function deleteManualConnection(id: string) {
		const res = await fetch(`/api/connections/${id}`, { method: 'DELETE' });
		if (res.ok) {
			manualConns = manualConns.filter(c => c.id !== id);
		}
	}

	// DAG(방향 비순환 그래프) 기반 중앙 방사형(Radial) 자동 정렬 함수
	function handleAutoLayout() {
		if (notes.length === 0) return;

		// 1. 간선(엣지) 정보 수집
		const incoming = new Map<string, string[]>();
		const outgoing = new Map<string, string[]>();
		notes.forEach(n => {
			incoming.set(n.id, []);
			outgoing.set(n.id, []);
		});

		const regex = /\[\[(.*?)\]\]/g;
		notes.forEach(source => {
			regex.lastIndex = 0;
			let match;
			while ((match = regex.exec(source.text)) !== null) {
				const targetText = match[1]?.trim().toLowerCase();
				if (!targetText) continue;
				const target = notes.find(n => n.id !== source.id && n.text.toLowerCase().includes(targetText));
				if (target) {
					outgoing.get(source.id)?.push(target.id);
					incoming.get(target.id)?.push(source.id);
				}
			}
		});

		// 2. 진입 차수(indegree)가 0인 노드를 루트로 설정
		let roots = notes.filter(n => incoming.get(n.id)?.length === 0);
		// 만약 모든 노드가 순환 구조라서 루트가 없다면, 첫 번째 노드를 루트로 취급
		if (roots.length === 0 && notes.length > 0) {
			roots = [notes[0]];
		}

		const levels = new Map<string, number>();
		const visited = new Set<string>();
		const queue: { id: string; level: number }[] = roots.map(n => ({ id: n.id, level: 0 }));

		// 3. BFS 방식으로 각 노드의 레벨(깊이) 계산
		while (queue.length > 0) {
			const curr = queue.shift()!;
			if (visited.has(curr.id)) continue;
			visited.add(curr.id);
			
			const maxLevel = Math.max(levels.get(curr.id) || 0, curr.level);
			levels.set(curr.id, maxLevel);

			outgoing.get(curr.id)?.forEach(targetId => {
				queue.push({ id: targetId, level: maxLevel + 1 });
			});
		}

		// 분리된 그래프의 외딴 노드들도 원점으로 처리
		notes.forEach(n => {
			if (!levels.has(n.id)) {
				levels.set(n.id, 0);
			}
		});

		// 4. 레벨(계층)별로 그룹핑
		const levelGroups: string[][] = [];
		for (const [id, lvl] of levels.entries()) {
			while (levelGroups.length <= lvl) levelGroups.push([]);
			levelGroups[lvl].push(id);
		}

		// 5. 방사형(Radial) 중심으로 퍼져나가는 레이아웃
		const centerX = 400; // 중심점에서 우측 하단으로 약간 이동시켜 여백 부여
		const centerY = 300;
		const radiusStep = 350; // 노드 계층당 넓어지는 거리 한도

		levelGroups.forEach((group, lvl) => {
			if (lvl === 0) {
				// Level 0 (최상위 부모들) - 중앙
				const count = group.length;
				group.forEach((id, index) => {
					// 중앙에 몰리되 루트가 여러 개면 살짝 퍼지게 (간선 교차 방지)
					const offset = (index - (count - 1) / 2) * 350;
					handleNodeMove(id, centerX + offset - 125, centerY - 60);
				});
			} else {
				// Level 1 이상 (자식 노드들) - 깊이에 따라 원형 퍼짐
				const count = group.length;
				const radius = lvl * radiusStep;
				group.forEach((id, index) => {
					// 상단 분점을 기준으로 원형 궤적상에 골고루 위치시킴
					// - PI/2 를 해주어서 12시 방향부터 원의 궤적을 그리도록 함 
					const angle = (index / count) * 2 * Math.PI - (Math.PI / 2);
					const newX = centerX + radius * Math.cos(angle) - 125;
					const newY = centerY + radius * Math.sin(angle) - 60;
					handleNodeMove(id, newX, newY);
				});
			}
		});
	}
</script>

<svelte:head>
	<title>Nodex</title>
</svelte:head>

<Sidebar 
	canvases={canvases} 
	activeCanvasId={activeCanvasId} 
	onselect={handleSelectCanvas}
	oncreate={handleCreateCanvas}
	ondelete={handleDeleteCanvas}
/>

<!-- 캔버스 영역: Sidebar(250px) 우측에 배치 -->
<div class="main-content" onpointermove={handleCanvasPointerMove} onpointerup={handleCanvasPointerUp}>
	<div class="toolbar">
		{#if activeCanvasId}
			<label class="toggle-link">
				<input type="checkbox" bind:checked={enableAutoLink} />
				[[]] 자동 연결
			</label>
			<button class="action-btn" onclick={handleAutoLayout}>그리드 정렬</button>
		{/if}
	</div>

	{#if activeCanvasId}
		<Canvas 
			oncanvasdoubleclick={handleDoubleClick} 
			bind:scale={canvasScale} 
			bind:panX={canvasPanX} 
			bind:panY={canvasPanY}
		>
			<!-- 연결선 렌더링 영역: 크기를 넉넉하게 잡고 포인터 이벤트를 끈다 (우클릭 삭제 등의 경우만 선로 인터랙션 허용) -->
			<svg 
				class="connections-layer" 
				width="10000" 
				height="10000" 
				style="position: absolute; top: -5000px; left: -5000px; overflow: visible; pointer-events: none;"
			>
				<!-- 기준점을 다시 0,0 원본으로 맞추기 위한 그룹 이동 -->
				<g transform="translate(5000, 5000)">
					<!-- 자동 마크다운 연결선 (단순 렌더링용, 클릭 불가) -->
					{#each autoConnections as line (line.key)}
						<path 
							d={line.path}
							stroke="#4da6ff" 
							stroke-width="3" 
							stroke-dasharray="5,5"
							fill="none"
							opacity="0.5"
							style="pointer-events: none;"
						/>
					{/each}

					<!-- 수동 드래그 연결선 (우클릭 삭제 가능) -->
					{#each manualConnectionsPaths as line (line.id)}
						<!-- svelte-ignore a11y_no_static_element_interactions -->
						<!-- svelte-ignore a11y_click_events_have_key_events -->
						<path 
							d={line.path}
							class="manual-path"
							stroke="#ffc107" 
							stroke-width="4" 
							fill="none"
							oncontextmenu={(e) => { e.preventDefault(); deleteManualConnection(line.id); }}
						/>
					{/each}

					<!-- 그림 중인 임시 선 -->
					{#if tempConnectionPath}
						<path 
							d={tempConnectionPath}
							stroke="#ffc107" 
							stroke-width="4" 
							fill="none"
							opacity="0.8"
							style="pointer-events: none;"
						/>
					{/if}
				</g>
			</svg>

			{#each notes as note (note.id)}
				<Node 
					id={note.id} 
					x={note.x} 
					y={note.y} 
					text={note.text} 
					onmove={handleNodeMove} 
					onedit={() => handleNodeEdit(note.id, note.text, note.x, note.y)}
					onportdown={handlePortDown}
					onresize={handleNodeResize}
				/>
			{/each}
		</Canvas>

		<BottomInput onsave={handleBottomInputSave} />
	{:else}
		<div class="no-canvas">
			<p>선택된 캔버스가 없습니다. 사이드바에서 새 캔버스를 만들어주세요.</p>
		</div>
	{/if}
</div>

{#if isEditing}
	<NodeEditor 
		x={editTargetX} 
		y={editTargetY} 
		initialText={editInitialText}
		onsave={handleSaveNote} 
		oncancel={handleCancelEdit} 
	/>
{/if}

<Help />

<style>
	.main-content {
		position: absolute;
		left: 250px; /* Sidebar width */
		top: 0;
		right: 0;
		bottom: 0;
		overflow: hidden;
	}

	.toolbar {
		position: absolute;
		top: 16px;
		right: 16px;
		z-index: 50;
		display: flex;
		gap: 12px;
		align-items: center;
	}

	.toggle-link {
		color: #e0e0e0;
		font-size: 13px;
		display: flex;
		align-items: center;
		gap: 6px;
		cursor: pointer;
	}

	.action-btn {
		background: #333;
		color: #e0e0e0;
		border: 1px solid #555;
		padding: 8px 16px;
		border-radius: 6px;
		cursor: pointer;
		font-size: 13px;
	}

	.action-btn:hover {
		background: #444;
	}

	.manual-path {
		cursor: crosshair;
		pointer-events: stroke;
		transition: stroke 0.2s, stroke-width 0.2s;
	}
	.manual-path:hover {
		stroke: #ff5555;
		stroke-width: 6;
	}

	.no-canvas {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 100%;
		color: #888;
		font-size: 18px;
	}
</style>
