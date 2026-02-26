<script lang="ts">
	import { getContext } from 'svelte';
	import { marked } from 'marked';

	export type PortPosition = 'top' | 'right' | 'bottom' | 'left';

	let { id, x, y, text, onmove, onedit, onportdown, onportenter, onresize } = $props<{
		id: string;
		x: number;
		y: number;
		text: string;
		onmove: (id: string, newX: number, newY: number) => void;
		onedit: () => void;
		onportdown?: (e: PointerEvent, nodeId: string, port: PortPosition) => void;
		onportenter?: (nodeId: string, port: PortPosition) => void;
		onresize?: (nodeId: string, width: number, height: number) => void;
	}>();

	const canvas = getContext<{ scale: number }>('canvas');

	let isDragging = $state(false);
	let startX = 0;
	let startY = 0;
	// svelte-ignore state_referenced_locally
	let currentX = $state(x);
	// svelte-ignore state_referenced_locally
	let currentY = $state(y);

	// 마크다운과 커스텀 위키 링크 파싱 (`[[링크 대상]]`)
	const htmlContent = $derived.by(() => {
		// 우선 `[[링크 텍스트]]`를 span 클래스로 치환 (추후 SVG 선 연결에 참고 가능)
		const linkedText = text.replace(/\[\[(.*?)\]\]/g, '<span class="wiki-link">#$1</span>');
		return marked(linkedText);
	});

	let nodeWidth = $state(250);
	let nodeHeight = $state(120);

	$effect(() => {
		if (!isDragging) {
			currentX = x;
			currentY = y;
		}
	});

	$effect(() => {
		onresize?.(id, nodeWidth, nodeHeight);
	});

	function handlePointerDown(e: PointerEvent) {
		if (e.button !== 0) return;
		isDragging = true;
		e.stopPropagation();
		(e.currentTarget as HTMLElement)?.setPointerCapture(e.pointerId);
		startX = e.clientX;
		startY = e.clientY;
	}

	function handlePointerMove(e: PointerEvent) {
		if (!isDragging) return;
		e.stopPropagation();

		const dx = (e.clientX - startX) / canvas.scale;
		const dy = (e.clientY - startY) / canvas.scale;

		currentX += dx;
		currentY += dy;

		startX = e.clientX;
		startY = e.clientY;

		onmove(id, currentX, currentY);
	}

	function handlePointerUp(e: PointerEvent) {
		if (!isDragging) return;
		isDragging = false;
		e.stopPropagation();
		(e.currentTarget as HTMLElement)?.releasePointerCapture(e.pointerId);
	}

	function handleDoubleClick(e: MouseEvent) {
		e.stopPropagation();
		onedit();
	}

	function handlePortDown(e: PointerEvent, port: PortPosition) {
		e.stopPropagation(); // 노드 드래그 방지
		onportdown?.(e, id, port);
	}

	function handlePortEnter(port: PortPosition) {
		onportenter?.(id, port);
	}
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
	role="presentation"
	class="node"
	style="transform: translate({currentX}px, {currentY}px);"
	bind:clientWidth={nodeWidth}
	bind:clientHeight={nodeHeight}
	onpointerdown={handlePointerDown}
	onpointermove={handlePointerMove}
	onpointerup={handlePointerUp}
	onpointercancel={handlePointerUp}
	ondblclick={handleDoubleClick}
>
	<!-- 포트 노드들 -->
	<div class="port top" 
		data-nodeid={id} data-port="top"
		onpointerdown={(e) => handlePortDown(e, 'top')} 
		onpointerenter={() => handlePortEnter('top')}
	></div>
	<div class="port right" 
		data-nodeid={id} data-port="right"
		onpointerdown={(e) => handlePortDown(e, 'right')} 
		onpointerenter={() => handlePortEnter('right')}
	></div>
	<div class="port bottom" 
		data-nodeid={id} data-port="bottom"
		onpointerdown={(e) => handlePortDown(e, 'bottom')} 
		onpointerenter={() => handlePortEnter('bottom')}
	></div>
	<div class="port left" 
		data-nodeid={id} data-port="left"
		onpointerdown={(e) => handlePortDown(e, 'left')} 
		onpointerenter={() => handlePortEnter('left')}
	></div>

	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class="node-content markdown-body">
		{@html htmlContent}
	</div>
</div>

<style>
	.node {
		position: absolute;
		top: 0;
		left: 0;
		width: 250px;
		background-color: #2d2d2d;
		border: 1px solid #4d4d4d;
		border-radius: 8px;
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
		cursor: grab;
		user-select: none;
		touch-action: none;
		transition: box-shadow 0.2s;
	}
	.node:active {
		cursor: grabbing;
		box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
		z-index: 10;
	}

	/* Port Styling */
	.port {
		position: absolute;
		width: 12px;
		height: 12px;
		background-color: #444;
		border: 2px solid #2d2d2d;
		border-radius: 50%;
		z-index: 15;
		cursor: crosshair;
		transition: background-color 0.2s, transform 0.1s;
	}
	.port:hover {
		background-color: #4da6ff;
		transform: scale(1.3);
	}
	
	/* Port Positions */
	.port.top {
		top: -6px;
		left: 50%;
		transform: translateX(-50%);
	}
	.port.top:hover {
		transform: translateX(-50%) scale(1.3);
	}

	.port.bottom {
		bottom: -6px;
		left: 50%;
		transform: translateX(-50%);
	}
	.port.bottom:hover {
		transform: translateX(-50%) scale(1.3);
	}

	.port.left {
		top: 50%;
		left: -6px;
		transform: translateY(-50%);
	}
	.port.left:hover {
		transform: translateY(-50%) scale(1.3);
	}

	.port.right {
		top: 50%;
		right: -6px;
		transform: translateY(-50%);
	}
	.port.right:hover {
		transform: translateY(-50%) scale(1.3);
	}


	.node-content {
		padding: 16px;
		color: #e0e0e0;
		font-size: 14px;
		line-height: 1.5;
		word-break: break-all;
	}

	:global(.markdown-body p) {
		margin: 0 0 10px 0;
	}
	:global(.markdown-body p:last-child) {
		margin-bottom: 0;
	}
	:global(.markdown-body .wiki-link) {
		color: #4da6ff;
		font-weight: 600;
		cursor: pointer;
	}
	:global(.markdown-body .wiki-link:hover) {
		text-decoration: underline;
	}
</style>
