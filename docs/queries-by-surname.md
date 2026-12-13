## Прості SELECT-запити
### Пошук пацієнтів за прізвищем

які пацієнти мають прізвище, що починається на «шев»

SQL-запит:

```sql
SELECT first_name, last_name
FROM patients
WHERE deleted_at IS NULL
WHERE last_name ILIKE 'шев%'
ORDER BY last_name;
```

Пояснення:
- `WHERE last_name ILIKE 'шев%'` відбирає пацієнтів, чиє прізвище починається з «шев». Знак `%` означає будь-які символи після.
- `ILIKE` ігнорує регістр, тому «Шевчук» і «ШЕВЧУК» знайдуться однаково. Звичайний `LIKE` розрізняє великі й малі літери.
- `ORDER BY last_name` сортує результат за алфавітом.
- Вибрано лише два потрібні стовпці, а не `SELECT *`.

Приклад виводу:

| first_name | last_name |
|------------|-----------|
| Анна | Шевчук |

### Заплановані прийоми з прізвищем пацієнта (з пагінацією)

який найближчий запланований прийом і до кого він записаний

SQL-запит:

```sql
SELECT a.appointment_id, a.appointment_date, p.last_name, a.status
FROM appointments a
JOIN patients p ON p.patient_id = a.patient_id
WHERE a.status = 'Заплановано'
ORDER BY a.appointment_date
LIMIT 1 OFFSET 0;
```

Пояснення:
- `JOIN patients p` додає прізвище пацієнта, якого немає в таблиці `appointments`.
- `WHERE a.status = 'Заплановано'` залишає лише заплановані прийоми.
- `ORDER BY a.appointment_date` сортує від найранішого прийому до найпізнішого. Без `ORDER BY` пагінація була б непередбачуваною, бо рядки могли б перемішуватися між сторінками.
- `LIMIT 1` бере один рядок, `OFFSET 0` пропускає нуль рядків, тобто це перша сторінка.

Приклад виводу:

| appointment_id | appointment_date | last_name | status |
|----------------|------------------|-----------|--------|
| 1 | 2026-10-27 10:00:00 | Шевчук | Заплановано |
