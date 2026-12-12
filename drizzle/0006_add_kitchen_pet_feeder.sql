UPDATE world_state
SET data = json_insert(
  data,
  '$.layouts.kitchen[#]',
  json('{"uid":"petfeeder-20261212","type":"petfeeder","x":-4.55,"z":0.15,"rot":90}')
)
WHERE id = 1
  AND json_type(data, '$.layouts.kitchen') = 'array'
  AND NOT EXISTS (
    SELECT 1
    FROM json_each(json_extract(data, '$.layouts.kitchen'))
    WHERE json_extract(value, '$.type') = 'petfeeder'
  );
--> statement-breakpoint
INSERT INTO event_log (text, created_at)
SELECT '傻妞在厨房靠墙放了个自动喂食器，装满了粮。以后白泽饿了自己就能开饭，再也不会饿肚子啦。',
       CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE EXISTS (SELECT 1 FROM world_state WHERE id = 1);
