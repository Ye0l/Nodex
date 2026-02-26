<script lang="ts">
	let { x, y, initialText = '', onsave, oncancel } = $props<{
		x: number;
		y: number;
		initialText?: string;
		onsave: (text: string, x: number, y: number) => void;
		oncancel: () => void;
	}>();

	// svelte-ignore state_referenced_locally
	let text = $state(initialText);
	let textarea: HTMLTextAreaElement | undefined = $state();

	$effect(() => {
		if (textarea) textarea.focus();
	});

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Enter' && e.ctrlKey) {
			handleSave();
		} else if (e.key === 'Escape') {
			oncancel();
		}
	}

	function handleSave() {
		if (text.trim()) {
			onsave(text.trim(), x, y);
		} else {
			oncancel();
		}
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="editor-overlay" onclick={oncancel}>
	<div class="editor-modal" onclick={(e) => e.stopPropagation()}>
		<h3>새 노트</h3>
		<textarea
			bind:this={textarea}
			bind:value={text}
			onkeydown={handleKeydown}
			placeholder="메모를 입력하세요... (Ctrl+Enter 저장, ESC 취소)"
		></textarea>
		<div class="actions">
			<button class="cancel" onclick={oncancel}>취소</button>
			<button class="save" onclick={handleSave}>저장</button>
		</div>
	</div>
</div>

<style>
	.editor-overlay {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background: rgba(0, 0, 0, 0.5);
		backdrop-filter: blur(2px);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 1000;
	}
	.editor-modal {
		background: #252526;
		border: 1px solid #3e3e42;
		border-radius: 8px;
		padding: 20px;
		width: 400px;
		max-width: 90vw;
		box-shadow: 0 10px 30px rgba(0, 0, 0, 0.6);
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	h3 {
		margin: 0;
		font-size: 16px;
		color: #ffffff;
		font-weight: 600;
	}
	textarea {
		width: 100%;
		height: 160px;
		background: #1e1e1e;
		color: #cccccc;
		border: 1px solid #3e3e42;
		border-radius: 4px;
		padding: 12px;
		font-size: 14px;
		resize: vertical;
		max-height: 60vh; /* 화면을 넘기지 않도록 최대 높이 설정 */
		overflow-y: auto; /* 내용이 길어지면 내부 스크롤 허용 */
		font-family: inherit;
		outline: none;
	}
	textarea:focus {
		border-color: #007acc;
	}
	.actions {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
	}
	button {
		padding: 8px 16px;
		border: none;
		border-radius: 4px;
		cursor: pointer;
		font-size: 14px;
		font-weight: 500;
	}
	.cancel {
		background: transparent;
		color: #a0a0a0;
	}
	.cancel:hover {
		background: rgba(255, 255, 255, 0.1);
		color: #e0e0e0;
	}
	.save {
		background: #007acc;
		color: white;
	}
	.save:hover {
		background: #008be6;
	}
</style>
