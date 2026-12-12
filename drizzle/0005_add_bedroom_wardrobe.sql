UPDATE world_state
SET data = json_insert(
  data,
  '$.layouts.bedroom[#]',
  json('{"uid":"wardrobe-20261212","type":"wardrobe","x":4.62,"z":-0.9,"rot":-90}')
)
WHERE id = 1
  AND json_type(data, '$.layouts.bedroom') = 'array'
  AND NOT EXISTS (
    SELECT 1
    FROM json_each(json_extract(data, '$.layouts.bedroom'))
    WHERE json_extract(value, '$.type') = 'wardrobe'
  );
