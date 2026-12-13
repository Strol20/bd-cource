### Рейтинг лікарів за відгуками

Бізнес-питання: які лікарі мають найвищу середню оцінку від пацієнтів? Враховуються лише лікарі з принаймні двома відгуками.

SQL-запит:

```sql
WITH doctor_rating AS (
    SELECT
        d.doctor_id,
        d.first_name || ' ' || d.last_name AS doctor,
        d.specialization,
        COUNT(r.review_id) AS reviews,
        ROUND(AVG(r.rating), 2) AS avg_rating,
        RANK() OVER (ORDER BY AVG(r.rating) DESC) AS place
    FROM doctors d
    JOIN appointments a ON a.doctor_id = d.doctor_id
    JOIN review r ON r.appointment_id = a.appointment_id
    WHERE d.deleted_at IS NULL
    GROUP BY d.doctor_id
    HAVING COUNT(r.review_id) >= 2
)
SELECT *
FROM doctor_rating
WHERE place <= 5
ORDER BY place;
```

Пояснення:
- `WHERE d.deleted_at IS NULL` виключає м'яко видалених лікарів.
- `JOIN` з'єднує лікарів з їхніми прийомами, а прийоми з відгуками. Таблиці `doctors`, `appointments`, `review` закривають ланцюжок.
- `GROUP BY d.doctor_id` рахує відгуки й середню оцінку окремо для кожного лікаря.
- `HAVING COUNT(r.review_id) >= 2` відсіює лікарів з одним відгуком.
- `RANK() OVER (ORDER BY AVG(r.rating) DESC)` дає місце в рейтингу без згортання рядків. Однакові оцінки отримують однакове місце, наступне місце пропускається.
- CTE `doctor_rating` відокремлює підрахунок від фільтрації за місцем, тому `WHERE place <= 5` працює над готовим результатом.
- `||` склеює ім'я та прізвище через пробіл.

Приклад для топ-5 (показано структуру, значення залежать від даних):

|doctor_id| doctor | specialization | reviews | avg_rating | place |
|---------|--------|----------------|---------|------------|-------|
| 2 | Іван Кравчук | Кардіолог | 2 | 4.50 | 1 |
| 1 | Олександр Мельник | Психотерапевт | 2 | 3.00 | 2 |