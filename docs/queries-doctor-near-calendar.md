### Розклад лікаря на найближчі дні 

**Бізнес-питання:** Які заплановані прийоми має лікар, і хто саме до нього записаний?

**SQL-запит:**

```sql
SELECT a.appointment_date, a.appointment_end,
       p.last_name || ' ' || p.first_name AS patient
FROM appointments a
JOIN patients p ON p.patient_id = a.patient_id
WHERE a.doctor_id = 1
  AND a.status = 'Заплановано'
  AND a.appointment_date >= '2026-12-11'
ORDER BY a.appointment_date
LIMIT 5;
```

**Приклад виводу:**

| appointment_date | appointment_end | patient |
|---|---|---|
| 2026-12-13 14:00:00 | 2026-12-13 14:30:00 | Шевчук Богдан |
| 2026-12-16 12:00:00 | 2026-12-16 12:30:00 | Кравець Віктор |
| 2026-12-19 10:00:00 | 2026-12-19 10:30:00 | Романюк Оксана |
| 2026-12-19 12:00:00 | 2026-12-19 12:30:00 | Мороз Віктор |
| 2026-12-22 10:00:00 | 2026-12-22 10:30:00 | Дмитренко Оксана |



### Кількість пацієнтів на найближчі дні

**Бізнес-питання:** Скільки запланованих прийомів призначено у лікаря з ID = 1 починаючи з 11 грудня 2026 року?

```sql
SELECT COUNT(*) AS planned_appointments
FROM appointments a
WHERE a.doctor_id = 1
  AND a.status = 'Заплановано'
  AND a.appointment_date >= '2026-12-11'
```
**Приклад виводу:**

| planned_appointments |
| --- |
| 14 |


Савченко