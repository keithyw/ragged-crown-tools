// The names behind a list of _ids, for a table cell. An _id whose record is gone
// shows as "(missing)".
export const namesOf = (
	_ids: string[] = [],
	records: { _id: string; name: string }[],
) =>
	_ids
		.map((_id) => records.find((r) => r._id === _id)?.name ?? '(missing)')
		.join(', ')
