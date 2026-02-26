import { json } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import type { RequestEvent } from './$types';

export async function GET({ url }: RequestEvent) {
	try {
		const canvasId = url.searchParams.get('canvas_id');
		if (!canvasId) return json({ error: 'canvas_id is required' }, { status: 400 });

		const result = await db.query(
			'SELECT * FROM nodes WHERE canvas_id = $1 ORDER BY created_at ASC',
			[canvasId]
		);
		return json(result.rows);
	} catch (e) {
		console.error('Error fetching nodes:', e);
		return json({ error: 'Failed to fetch nodes' }, { status: 500 });
	}
}

export async function POST({ request }: RequestEvent) {
	try {
		const { canvas_id, content, x, y } = await request.json();
		if (!canvas_id || !content) {
			return json({ error: 'canvas_id and content are required' }, { status: 400 });
		}

		const result = await db.query(
			'INSERT INTO nodes (canvas_id, content, x, y) VALUES ($1, $2, $3, $4) RETURNING *',
			[canvas_id, content, x || 0, y || 0]
		);
		return json(result.rows[0]);
	} catch (e) {
		console.error('Error creating node:', e);
		return json({ error: 'Failed to create node' }, { status: 500 });
	}
}
