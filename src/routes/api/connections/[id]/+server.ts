import { json } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import type { RequestEvent } from './$types';

export async function DELETE({ params }: RequestEvent) {
	try {
		const { id } = params;
		const result = await db.query('DELETE FROM connections WHERE id = $1 RETURNING id', [id]);
		
		if (result.rowCount === 0) {
			return json({ error: 'Connection not found' }, { status: 404 });
		}
		return json({ success: true, id });
	} catch (e) {
		console.error('Error deleting connection:', e);
		return json({ error: 'Failed to delete connection' }, { status: 500 });
	}
}
