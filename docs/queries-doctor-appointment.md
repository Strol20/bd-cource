### Запит: Пошук пацієнтів за частиною прізвища

**Бізнес-питання:** Яка ефективність та завантаженість активних лікарів (з кількістю записів від 8 на місяць)?

**SQL-запит:**
```sql
SELECT d.last_name AS doctor,
      COUNT(*) AS total,
      COUNT(*) FILTER (WHERE a.status = 'Завершено') AS completed,
      COUNT(*) FILTER (WHERE a.status = 'Скасовано')  AS cancelled,
      100.0 * COUNT(*) FILTER (WHERE a.status = 'Скасовано') / COUNT(*) AS cancel_pct,
      SUM(EXTRACT(EPOCH FROM (a.appointment_end - a.appointment_date))) FILTER (WHERE a.status = 'Завершено') / 3600 AS hours
FROM appointments a
JOIN doctors d ON d.doctor_id = a.doctor_id
WHERE a.appointment_date >= '2026-11-01'
  AND a.appointment_date <  '2026-12-01'
GROUP BY d.doctor_id, d.last_name
HAVING COUNT(*) >= 1
ORDER BY total DESC, d.last_name;
```
**Приклад виводу:**

| doctor | total | completed | cancelled | cancel_pct | hours |
|---|---|---|---|---|---|
| Коваленко | 24 | 21 | 2 | 8.3 | 14.5 |
| Мельник | 18 | 15 | 3 | 16.7 | 11.0 |
| Бондаренко | 15 | 14 | 1 | 6.7 | 9.5 |
| Ткаченко | 12 | 10 | 2 | 16.7 | 6.0 |
| Кравчук | 9 | 9 | 0 | 0.0 | 4.5 |

Савченко