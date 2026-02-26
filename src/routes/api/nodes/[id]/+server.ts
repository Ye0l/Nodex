import { json } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import type { RequestEvent } from './$types';

export async function PUT({ params, request }: RequestEvent) {
	try {
		const { id } = params;
		const updates = await request.json();
		
		const fields = [];
		const values = [id];
		let index = 2;

		if (updates.content !== undefined) {
			fields.push(`content = $${index++}`);
			values.push(updates.content);
		}
		if (updates.x !== undefined) {
			fields.push(`x = $${index++}`);
			values.push(updates.x);
		}
		if (updates.y !== undefined) {
			fields.push(`y = $${index++}`);
			values.push(updates.y);
		}

		if (fields.length === 0) {
			return json({ error: 'No fields to update' }, { status: 400 });
		}

		fields.push(`updated_at = CURRENT_TIMESTAMP`);

		const query = `
			UPDATE nodes 
			SET ${fields.join(', ')}
			WHERE id = $1
			RETURNING *
		`;

		const result = await db.query(query, values);
		if (result.rowCount === 0) {
			return json({ error: 'Node not found' }, { status: 404 });
		}

		return json(result.rows[0]);
	} catch (e) {
		console.error('Error updating node:', e);
		return json({ error: 'Failed to update node' }, { status: 500 });
	}
}

export async function DELETE({ params }: RequestEvent) {
	try {
		const { id } = params;
		const result = await db.query('DELETE FROM nodes WHERE id = $1 RETURNING id', [id]);
		
		if (result.rowCount === 0) {
			return json({ error: 'Node not found' }, { status: 404 });
		}
		return json({ success: true, id });
	} catch (e) {
		console.error('Error deleting node:', e);
		return json({ error: 'Failed to delete node' }, { status: 500 });
	}
}
