# Інформаційна система медичного закладу (Hospital Management Backend)

## Назва проєкту та опис

* **Назва проєкту:** Інформаційна система медичного закладу (Hospital Management Backend)
* **Опис предметної області та призначення:** Програмний застосунок для автоматизації обліку роботи лікарні/клініки. Система забезпечує ведення реєстру відділень, лікарів (із підтримкою роботи в кількох відділеннях) та пацієнтів, планування прийомів із запобіганням накладанню часових інтервалів, фіксацію призначеного лікування, збереження історії відвідувань (через м'яке видалення) та облік відгуків пацієнтів.
* **Роботу Виконували студенти групи ІМ-52:**
  * *Савченко Платон*
  * *Савенко Марина*

---

## Технологічний стек

| Компонент | Технологія |
|---|---|
| Мова та середовище | JavaScript (ES Modules), Node.js 22+ (у Docker використовується 22; розробка велася на `v26.13.1`) |
| СКБД | PostgreSQL 17 (Docker) |
| ORM / SQL builder | Prisma `v6.19.3`: міграції на чистому SQL, Prisma Client для транзакцій, `$queryRaw` для аналітичних запитів |
| Тестування | Vitest: unit-тести (з моками) та інтеграційні тести на окремій тестовій БД, покриття через `@vitest/coverage-v8` |
| Контейнеризація | Docker Compose: PostgreSQL, контейнер додатку, pgAdmin, окремий сервіс для тестів |

---

## Швидкий старт (Docker)

Потрібен лише Docker.

```powershell
git clone https://github.com/Strol20/bd-cource.git
Скопіювати .example.env та переіменувати в .env
# необов'язково: без .env діють значення за замовчуванням
docker compose up --build
```

Що відбувається:

1. Запускається PostgreSQL і створюються бази `hospital` та `hospital_test`.
2. Контейнер `app` застосовує міграції (`prisma migrate deploy`) і виконує `npm start`, який виводить кількість пацієнтів.
3. Контейнер `app` після цього завершується з кодом 0. Це нормально: у проєкті немає сервера, який працював би постійно.
4. pgAdmin доступний на http://localhost:8080.

Щоб наповнити базу тестовими даними:

```powershell
#В env встановити такий параметр
SEED_ON_START="true"; 
docker compose up --build app

```

> Seed очищає таблиці, тому за замовчуванням вимкнений.

---

## Налаштування без контейнера додатку

1. **Встановіть залежності:**
   ```powershell
   npm install
   ```
2. **Створіть `.env` із шаблону:**
   ```powershell
   Скопіюйте.example.env і переіменуйте в .env
   ```
3. **Запустіть лише базу та pgAdmin:**
   ```powershell
   docker compose up -d postgres pgadmin
   ```
4. **Згенеруйте Prisma Client і застосуйте міграції:**
   ```powershell
   npx prisma generate
   npx prisma migrate deploy
   ```
5. **Заповніть базу тестовими даними:**
   ```powershell
   npm run seed
   ```

---

## Облікові дані

Значення нижче діють за замовчуванням у `docker-compose.yml` і збігаються з `.example.env`. Це стандартні паролі. Для повноціного використання змініть їх у `.env`.

| Сервіс | Параметр | Значення |
|---|---|---|
| PostgreSQL | Користувач / пароль | `postgres` / `password123` |
| PostgreSQL | Бази | `hospital` (основна), `hospital_test` (тести) |
| PostgreSQL | Хост, порт | `localhost:5432` з комп'ютера, `postgres:5432` з інших контейнерів |
| pgAdmin | Адреса | http://localhost:8080 |
| pgAdmin | Email / пароль | `admin@admin.com` / `admin123` |

Підключення до бази в pgAdmin: **Register → Server → Connection**, хост `postgres` (не `localhost`, бо pgAdmin працює в контейнері), порт `5432`, користувач `postgres`, пароль `password123`.

Змінні `.env`:

| Змінна | За замовчуванням | Призначення |
|---|---|---|
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | `postgres`, `password123`, `hospital` | Налаштування PostgreSQL |
| `PGADMIN_EMAIL`, `PGADMIN_PASSWORD` | `admin@admin.com`, `admin123` | Вхід у pgAdmin |
| `DATABASE_URL` | `postgresql://postgres:password123@localhost:5432/hospital` | Підключення для запуску без Docker; у контейнері його формує compose |
| `SEED_ON_START` | `false` | `true`: наповнити БД після міграцій (очищає таблиці!) |

**Важливо:**
- Пароль у `DATABASE_URL` має збігатися з `POSTGRES_PASSWORD`; спецсимволи (`@`, `:`, `/`, `#`) у ньому треба кодувати (`@` → `%40`).
- PostgreSQL бере пароль лише при першому створенні тому `pgdata`. Після зміни пароля виконайте `docker compose down -v` (це видалить дані БД) і запустіть знову.
- Файл `.env` не потрапляє в git.

---

## Запуск додатку

```powershell
npm start                       # перевірка підключення: виводить кількість пацієнтів
npm run seed                    # наповнення БД тестовими даними
npx tsx src/examples.js         # демонстрація сценаріїв (запускати на щойно заповненій БД)
```

`src/examples.js` змінює дані (створює й видаляє записи), тому перед повторним запуском виконайте `npm run seed`.

---

## Запуск тестів

Інтеграційні тести працюють з окремою базою `hospital_test`. У `test/helpers.js` є захист: якщо в `DATABASE_URL` немає слова `test`, очищення таблиць заблоковано.

### У Docker (рекомендовано)

```powershell
docker compose --profile test run --rm test
```

Контейнер сам застосовує міграції до `hospital_test` і запускає `npm test`.

> База `hospital_test` створюється автоматично лише при першому створенні тому `pgdata`. Якщо том уже існував, створіть її вручну:
> ```powershell
> docker compose exec postgres psql -U postgres -c "CREATE DATABASE hospital_test;"
> ```

### Локально

```powershell
$env:DATABASE_URL="postgresql://postgres:password123@localhost:5432/hospital_test"
npx prisma migrate deploy
Remove-Item Env:DATABASE_URL
npm test
```

Після першого налаштування достатньо `npm test`.

### Окремі файли та покриття

```powershell
npx vitest run test/integration/appointment.service.test.js
npx vitest run test/unit/validators.test.js
npx vitest run --coverage        # звіт покриття (папка coverage/ не потрапляє в git)
```

### Покриття тестами

Вимірюється командою `npx vitest run --coverage` (провайдер v8, лише код з `src/`; скрипти `seed.js`, `check.js`, `examples.js` виключені).

<!-- Оновіть цифри після запуску з аналітичними тестами. -->

| Шар | Оператори | Гілки | Функції | Рядки |
|---|---|---|---|---|
| `src/service` | 98.01% | 96.93% | 100% | 100% |
| `src/repositories` | 84.61% | 100% | 85.71% | 84.61% |
| `src/utils` | 100% | 94.73% | 100% | 100% |
| `src/errors`, `src/db.js` | 100% | 100% | 100% | 100% |
| **Усього** | **95.73%** | **96.85%** | **93.33%** | **96.73%** |

### Види тестів

* **Інтеграційні** (`test/integration/`): сервіси на реальній тестовій БД: транзакції, відкат, блокування, обмеження, soft delete, результати аналітичних запитів.
* **Unit** (`test/unit/`): валідатори та передача параметрів у репозиторій (з моками, без БД).

---

## База даних

Схема: 7 пов'язаних таблиць: `departments`, `doctors`, `doctor_departments`, `patients`, `appointments`, `treatments`, `review`. Міграції: `prisma/migrations/`.

* Первинні та зовнішні ключі, `CHECK`-обмеження, індекси.
* `EXCLUDE USING gist`: лікар або пацієнт не можуть мати два перетинні прийоми (скасовані не враховуються).
* М'яке видалення лікарів і пацієнтів через `deleted_at`, щоб історія прийомів лишалася для звітів.

Діаграма й опис таблиць: [docs/scheme.md](docs/scheme.md).

---

## Сценарії та API сервісного шару

Усі функції імпортуються з `src/service/`. Додаток запускається через `tsx` (`npx tsx script.js`).

### Відповідність вимогам

| Тип операції | Функції | Що демонструє |
|---|---|---|
| Складне створення | `createAppointment`, `addTreatment` | Транзакція, валідація, блокування лікаря й пацієнта, перевірка перетину, відкат при помилці |
| Оновлення | `updateTreatment` | Блокування `FOR UPDATE`, перевірка поточного статусу |
| Видалення | `softDeleteDoctor`, `softDeletePatient`, `deleteDepartment` | М'яке видалення з перевіркою майбутніх прийомів; жорстке видалення відділення без лікарів |
| Прості SELECT | `searchPatients`, `searchDoctors`, `searchPatientsBySurname`, `getScheduledAppointments`, `getCanceledAppointments`, `getDoctorSchedule`, `getPlannedAppointmentsCount` | `WHERE`, `JOIN`, `ORDER BY`, `LIMIT/OFFSET` |
| Аналітичні запити | `getDoctorWorkload`, `getDoctorRating` | `GROUP BY`, `HAVING`, `FILTER`, CTE, `RANK() OVER` |

### Прийоми та лікування

| Функція | Призначення |
|---|---|
| `createAppointment(input)` | Запис на прийом разом із призначеннями (одна транзакція) |
| `addTreatment(appointmentId, { type })` | Додавання лікування до прийому |
| `updateTreatment(treatmentId, data)` | Зміна типу чи статусу лікування з блокуванням рядка |
| `getTreatment(treatmentId)` | Отримання лікування |
| `listTreatments(appointmentId)` | Список лікувань прийому |

### Лікарі, пацієнти, відділення

| Функція | Призначення |
|---|---|
| `searchDoctors(specialization, page, size)` | Пошук лікарів за спеціалізацією з пагінацією |
| `softDeleteDoctor(doctorId)` | М'яке видалення лікаря |
| `searchPatients(lastName, page, size)` | Пошук пацієнтів за прізвищем |
| `softDeletePatient(patientId)` | М'яке видалення пацієнта |
| `listDepartments()`, `getDepartment(id)` | Перегляд відділень |
| `createDepartment(input)`, `updateDepartment(id, data)` | Створення й оновлення відділення |
| `deleteDepartment(id)` | Жорстке видалення відділення без лікарів |
| `assignDoctor(doctorId, departmentId)`, `unassignDoctor(...)` | Призначення й вилучення лікаря з відділення |
| `listDepartmentDoctors(departmentId)` | Лікарі відділення |

### Запити й аналітика (`src/service/analytics.service.js`)

| Функція | Призначення | Документація |
|---|---|---|
| `searchPatientsBySurname(prefix, page, size)` | Пацієнти за початком прізвища | [queries-by-surname.md](docs/queries-by-surname.md) |
| `getScheduledAppointments(page, size)` | Найближчі заплановані прийоми з прізвищем пацієнта | [queries-by-surname.md](docs/queries-by-surname.md) |
| `getCanceledAppointments(from, to, page, size)` | Скасовані прийоми за період | [queries-canceled-appointment.md](docs/queries-canceled-appointment.md) |
| `getDoctorSchedule(doctorId, from, limit)` | Розклад лікаря | [queries-doctor-near-calendar.md](docs/queries-doctor-near-calendar.md) |
| `getPlannedAppointmentsCount(doctorId, from)` | Кількість запланованих прийомів лікаря | [queries-doctor-near-calendar.md](docs/queries-doctor-near-calendar.md) |
| **`getDoctorWorkload(from, to, minAppointments)`** | Завантаженість і ефективність лікарів: кількість, скасування, години | [queries-doctor-appointment.md](docs/queries-doctor-appointment.md) |
| **`getDoctorRating(minReviews, topN)`** | Топ лікарів за середньою оцінкою (CTE + `RANK`) | [queries-doctor-ratiing.md](docs/queries-doctor-ratiing.md) |

SQL, пояснення та приклади виводу для кожного запиту: у файлах `docs/queries-*.md`.

### Приклади використання

```js
import { createAppointment } from "./src/service/appointment.service.js";
import { updateTreatment } from "./src/service/treatment.service.js";
import { searchPatients } from "./src/service/patient.service.js";
import { getDoctorRating, getDoctorWorkload } from "./src/service/analytics.service.js";

// Запис на прийом із призначеннями (транзакція)
const appointment = await createAppointment({
  patientId: 1,
  doctorId: 2,
  start: new Date("2027-02-10T10:00:00Z"),
  end: new Date("2027-02-10T11:00:00Z"),
  treatments: [{ type: "ЕхоКГ" }],
});

// Зміна статусу лікування
await updateTreatment(1, { status: "В процесі" });

// Пошук пацієнтів за прізвищем із пагінацією
const patients = await searchPatients("тка", 1, 10);

// Аналітика: рейтинг лікарів (мінімум 2 відгуки, топ-5)
const top = await getDoctorRating(2, 5);

// Аналітика: завантаженість лікарів за січень 2030
const workload = await getDoctorWorkload(
  new Date("2030-01-01T00:00:00Z"),
  new Date("2030-02-01T00:00:00Z"),
);
```

Повний сценарій із обробкою помилок: [src/examples.js](src/examples.js).

### Помилки

| Клас | Коли виникає |
|---|---|
| `ValidationError` | некоректні вхідні дані |
| `NotFoundError` | запис не знайдено або м'яко видалений |
| `ConflictError` | порушення бізнес-правила чи унікальності (наприклад, лікар зайнятий у цей час) |

---

## Структура проєкту

```text
├── docs/                          # Документація: вимоги, схема БД, аналітичні запити
│   ├── scheme.md                  # Діаграма й опис таблиць
│   └── queries-*.md               # SQL-запити з поясненнями
├── docker/
│   ├── entrypoint.sh              # Міграції (і seed за потреби) перед запуском додатку
│   └── postgres/init-test-db.sql  # Створення тестової БД hospital_test
├── prisma/
│   ├── migrations/                # SQL-міграції (таблиці, індекси, CHECK, EXCLUDE)
│   └── schema.prisma              # Моделі даних і генератор Prisma Client
├── src/
│   ├── errors/                    # ValidationError, NotFoundError, ConflictError
│   ├── repositories/              # Доступ до даних: Prisma, $queryRaw, блокування FOR UPDATE
│   ├── service/                   # Бізнес-логіка: транзакції, перевірки, soft delete, аналітика
│   ├── utils/                     # Валідатори та допоміжні функції
│   ├── db.js                      # Єдиний екземпляр PrismaClient
│   ├── seed.js                    # Наповнення БД тестовими даними
│   ├── check.js                   # Перевірка підключення до БД (npm start)
│   └── examples.js                # Демонстрація сценаріїв
├── test/
│   ├── helpers.js                 # Очищення БД і фабрики тестових даних
│   ├── integration/               # Інтеграційні тести на тестовій БД
│   └── unit/                      # Unit-тести валідаторів і сервісів з моками
├── .example.env                   # Шаблон змінних середовища
├── CONTRIBUTIONS.md               # Внесок кожного учасника
├── Dockerfile                     # Образ контейнера додатку
├── docker-compose.yml             # PostgreSQL, app, test (profile), pgAdmin
├── package.json                   # Залежності та npm-скрипти
├── prisma.config.ts               # Конфігурація Prisma CLI
└── vitest.config.js               # Конфігурація тестів і покриття
```
