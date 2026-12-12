UPDATE world_state
SET data = json_insert(
  data,
  '$.layouts.living[#]',
  json('{"uid":"catbed-20261212","type":"catbed","x":3.35,"z":-0.75,"rot":0}')
)
WHERE id = 1
  AND json_type(data, '$.layouts.living') = 'array'
  AND NOT EXISTS (
    SELECT 1
    FROM json_each(json_extract(data, '$.layouts.living'))
    WHERE json_extract(value, '$.type') = 'catbed'
  );
--> statement-breakpoint
UPDATE world_state
SET data = json_set(
  data,
  '$.cat',
  json_object(
    'name', '大橘',
    'satiety', 78,
    'bond', 8,
    'adoptedAt', CAST(strftime('%s', 'now') AS INTEGER) * 1000,
    'lastFedAt', NULL,
    'lastPatAt', NULL,
    'room', 'living',
    'x', 3.35,
    'z', -0.75
  )
)
WHERE id = 1
  AND json_type(data, '$.cat') IS NULL;
--> statement-breakpoint
INSERT INTO event_log (text, created_at)
SELECT '家里来了一只大橘！傻妞在客厅角落给它安了个软乎乎的猫窝，它转了两圈就团进去睡了，以后就是一家人啦。',
       CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE EXISTS (SELECT 1 FROM world_state WHERE id = 1);
