interface EditorJsBlock {
	type?: string;
	data?: Record<string, unknown>;
}

interface EditorJsPayload {
	blocks?: EditorJsBlock[];
}

function blockText(data: Record<string, unknown> | undefined): string {
	if (!data) return '';

	const text = data.text;
	if (typeof text === 'string') return text.trim();

	const items = data.items;
	if (Array.isArray(items)) {
		return items
			.map((item) => (typeof item === 'string' ? item.trim() : ''))
			.filter(Boolean)
			.join('\n');
	}

	return '';
}

function blockToPlain(block: EditorJsBlock): string {
	const type = block.type ?? '';
	const data = block.data;

	switch (type) {
		case 'paragraph':
		case 'quote':
		case 'blockquote':
		case 'code':
			return blockText(data);
		case 'header': {
			const text = blockText(data);
			return text;
		}
		case 'list':
			return blockText(data);
		default:
			return blockText(data);
	}
}

function isEditorJsPayload(value: unknown): value is EditorJsPayload {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
	const blocks = (value as EditorJsPayload).blocks;
	return Array.isArray(blocks);
}

/** Saleor Dashboard stores product/collection descriptions as Editor.js JSON. */
export function saleorDescriptionToPlainText(raw: string | null | undefined): string {
	if (raw == null) return '';
	const trimmed = raw.trim();
	if (!trimmed) return '';

	if (!trimmed.startsWith('{')) return raw;

	let parsed: unknown;
	try {
		parsed = JSON.parse(trimmed) as unknown;
	} catch {
		return raw;
	}

	if (!isEditorJsPayload(parsed)) return raw;

	const parts = parsed.blocks?.map(blockToPlain).filter(Boolean) ?? [];
	return parts.join('\n\n');
}