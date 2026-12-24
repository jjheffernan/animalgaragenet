import { describe, expect, it } from 'vitest';
import { saleorDescriptionToPlainText } from './description';

const stickerEditorJs = `{"time": 1797957259885, "blocks": [{"id": "720096cda3", "data": {"text": "Weatherproof die-cut vinyl stickers featuring the AnimalGarage Gymkhana censor-bar artwork. Sold as singles or a 3-pack to add on to merch orders and pass the $75 free-shipping threshold."}, "type": "paragraph"}], "version": "2.24.3"}`;

const expectedStickerText =
	'Weatherproof die-cut vinyl stickers featuring the AnimalGarage Gymkhana censor-bar artwork. Sold as singles or a 3-pack to add on to merch orders and pass the $75 free-shipping threshold.';

describe('saleorDescriptionToPlainText', () => {
	it('extracts paragraph text from Editor.js JSON', () => {
		expect(saleorDescriptionToPlainText(stickerEditorJs)).toBe(expectedStickerText);
	});

	it('leaves plain text unchanged', () => {
		expect(saleorDescriptionToPlainText('Classic garage tee.')).toBe('Classic garage tee.');
	});

	it('handles empty and nullish input', () => {
		expect(saleorDescriptionToPlainText('')).toBe('');
		expect(saleorDescriptionToPlainText(null)).toBe('');
		expect(saleorDescriptionToPlainText(undefined)).toBe('');
	});

	it('joins multiple blocks', () => {
		const json = JSON.stringify({
			blocks: [
				{ type: 'header', data: { text: 'Specs', level: 2 } },
				{ type: 'paragraph', data: { text: 'Die-cut vinyl.' } },
				{
					type: 'list',
					data: { style: 'unordered', items: ['Item one', 'Item two'] }
				},
				{ type: 'quote', data: { text: 'Built to last.' } }
			]
		});
		expect(saleorDescriptionToPlainText(json)).toBe(
			['Specs', 'Die-cut vinyl.', 'Item one\nItem two', 'Built to last.'].join('\n\n')
		);
	});

	it('returns invalid JSON-looking strings unchanged', () => {
		const bad = '{not json';
		expect(saleorDescriptionToPlainText(bad)).toBe(bad);
	});
});