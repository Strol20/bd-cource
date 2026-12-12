### Перегляд скасованих прийомів за місяць із пагінацією

**Бізнес-питання:** Які прийоми були скасовані у листопаді 2026 року у хронологічному порядку?

**SQL-запит:**

```sql
SELECT appointment_id, doctor_id, patient_id, appointment_date
FROM appointments
WHERE status = 'Скасовано'
  AND appointment_date >= '2026-11-01'
  AND appointment_date <  '2026-12-01'
ORDER BY appointment_date
LIMIT 5 OFFSET 0;
```

**Приклад виводу:**

| appointment_id | doctor_id | patient_id | appointment_date |
| :--- | :--- | :--- | :--- |
| 104 | 3 | 40 | 2026-11-02 09:30:00 |
| 118 | 1 | 12 | 2026-11-05 14:00:00 |
| 125 | 5 | 27 | 2026-11-11 11:15:00 |
| 142 | 2 | 19 | 2026-11-18 16:45:00 |
| 159 | 3 | 31 | 2026-11-24 10:00:00 |


Савченко