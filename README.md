# Інформаційна система медичного закладу (Hospital Management Backend)

## Назва проєкту та опис

* **Назва проєкту:** Інформаційна система медичного закладу (Hospital Management Backend)
* **Опис предметної області та призначення:** Програмний застосунок для автоматизації обліку роботи лікарні/клініки. Система забезпечує ведення реєстру відділень, лікарів (із підтримкою роботи в кількох відділеннях) та пацієнтів, планування прийомів із запобіганням накладанню часових інтервалів, фіксацію призначеного лікування, збереження історії відвідувань (через м'яке видалення) та облік відгуків пацієнтів.
* **Роботу Виконували студенти групи ІМ-52:**
  * *Савченко Платон*
  * *Савенко Марина*

---

## Технологічний стек

* **Мова програмування та середовище виконання:** JavaScript (ES Modules) / TypeScript, Node.js `v26.13.1`
* **Система керування базами даних (СКБД):** PostgreSQL (розгортається у Docker-контейнері)
* **Бібліотека ORM / SQL builder:** Prisma `v6.19.3` (міграції на чистому SQL + Prisma Client для транзакцій і запитів)
* **Фреймворк тестування:** Vitest (unit-тести з моками та інтеграційні тести на ізольованій тестовій БД)

---

## Інструкції з налаштування

1. **Клонуйте репозиторій та перейдіть у директорію проєкту:**
   ```powershell
   git clone <URL-вашого-репозиторію-форку>
   cd bd-cource
   ```

2. **Встановіть залежності проєкту:**
   ```powershell
   npm install
   ```

3. **Налаштуйте змінні середовища:**
   Створіть у корені проєкту файл `.env` та вкажіть рядок підключення до основної бази даних:
   ```env
   DATABASE_URL="postgresql://postgres:password123@localhost:5432/hospital"
   ```

4. **Запустіть сервіси бази даних у Docker:**
   ```powershell
   docker compose up -d
   ```

5. **Застосуйте міграції та згенеруйте Prisma Client:**
   ```powershell
   npx prisma migrate deploy
   npx prisma generate
   ```

6. **Заповніть базу даних початковими тестовими даними (Seed):**
   ```powershell
   npm run seed
   ```

---

## Облікові дані

Значення нижче використовуються за замовчуванням у `docker-compose.yml` і збігаються з `.example.env`. Це навчальні паролі: для іншого використання змініть їх у `.env`.

### PostgreSQL

| Параметр | Значення |
|---|---|
| Користувач | `postgres` |
| Пароль | `password123` |
| Основна база | `hospital` |
| Тестова база | `hospital_test` |
| Хост (з комп'ютера) | `localhost` |
| Хост (з іншого контейнера) | `postgres` |
| Порт | `5432` |

### pgAdmin

| Параметр | Значення |
|---|---|
| Адреса | http://localhost:8080 |
| Email (логін) | `admin@admin.com` |
| Пароль | `admin123` |

### Рядки підключення

| Де використовується | Рядок |
|---|---|
| Локальний запуск (`npm start`, `npm run seed`) | `postgresql://postgres:password123@localhost:5432/hospital` |
| Локальні тести | `postgresql://postgres:password123@localhost:5432/hospital_test` |
| Контейнер `app` | формується в compose автоматично, хост `postgres` |

### Змінні `.env`

| Змінна | За замовчуванням | Призначення |
|---|---|---|
| `POSTGRES_USER` | `postgres` | Користувач PostgreSQL |
| `POSTGRES_PASSWORD` | `password123` | Пароль PostgreSQL |
| `POSTGRES_DB` | `hospital` | Назва основної бази |
| `PGADMIN_EMAIL` | `admin@admin.com` | Логін для pgAdmin |
| `PGADMIN_PASSWORD` | `admin123` | Пароль для pgAdmin |
| `DATABASE_URL` | див. вище | Підключення без Docker |
| `SEED_ON_START` | `false` | `true` наповнює БД тестовими даними (очищає таблиці!) |

Щоб налаштувати власні значення, скопіюйте : `.example.env `і переназвіть в `.env`.

**Важливо:**
- Пароль у `DATABASE_URL` має збігатися з `POSTGRES_PASSWORD`.
- Postgres бере пароль лише при першому створенні тому `pgdata`. Після зміни пароля виконайте `docker compose down -v` (це видалить дані БД) і запустіть знову.
- Якщо в паролі є спеціальні символи (`@`, `:`, `/`, `#`), їх треба закодувати в `DATABASE_URL` (наприклад, `@` → `%40`).

---

## Запуск додатку

Для запуску головного файлу або перевірки підключення та роботи сервісів виконайте:

```powershell
# Запуск основного скрипту (якщо налаштований у package.json)
npm start

# Або запуск перевірки підключення до БД
npx tsx src/check.js
```

---

## Запуск тестів

Інтеграційні тести працюють з окремою тестовою базою даних `hospital_test` (у `test/helpers.js` передбачено захист, який блокує очищення таблиць, якщо в `DATABASE_URL` немає слова `test`).

### Запустити всі тести (створення тестової БД, міграції та запуск Vitest)

Виконайте у PowerShell (створення бази `hospital_test` потрібне лише при першому запуску):

```powershell
docker compose exec postgres psql -U postgres -c "CREATE DATABASE hospital_test;"
$env:DATABASE_URL="postgresql://postgres:password123@localhost:5432/hospital_test"
npx prisma migrate deploy
Remove-Item Env:DATABASE_URL
npm test
```

> **Примітка:** Якщо база `hospital_test` уже створена і міграції застосовані, надалі для запуску всіх тестів достатньо виконати:
> ```powershell
> npm test
> ```

Щоб подивитися наскільки тести покриваються, виконайте команду npx vitest run --coverage

### Запустити конкретний тестовий файл

Використовуйте `npx vitest run` із зазначенням шляху до потрібного файлу:

```powershell
# Приклад запуску інтеграційних тестів запису на прийом
npx vitest run test/integration/appointment.service.test.js

# Приклад запуску unit-тестів валідаторів
npx vitest run test/unit/validators.test.js
```

---

## Огляд структури проєкту

```text
├── docs/                        # Проєктна документація, вимоги, опис схеми БД та аналітичні SQL-запити
├── prisma/
│   ├── migrations/              # SQL-міграції схеми БД (таблиці, індекси, CHECK та EXCLUDE обмеження)
│   └── schema.prisma            # Опис моделей даних та конфігурація генератора Prisma
├── src/
│   ├── errors/                  # Кастомні класи помилок (ValidationError, NotFoundError, ConflictError)
│   ├── repositories/            # Шар доступу до даних: SQL/Prisma-запити та блокування рядків (FOR UPDATE)
│   ├── service/                 # Шар бізнес-логіки: транзакції, перевірка перетинів розкладу, soft-delete
│   ├── utils/                   # Допоміжні функції валідації вхідних даних (requireId, requireString, pickValid)
│   ├── check.js                 # Скрипт перевірки підключення до бази даних
│   ├── db.js                    # Ініціалізація та експорт єдиного екземпляра PrismaClient
│   └── seed.js                  # Скрипт наповнення БД початковими тестовими даними
├── test/
│   ├── helpers.js               # Допоміжні функції для тестів (очищення БД TRUNCATE, фабрики тестових даних)
│   ├── integration/                 # Інтеграційні тести сервісного шару на реальній тестовій БД
│   └── unit/              # Unit-тести валідації та бізнес-логіки з ізоляцією залежностей (mocks)
├── .example.env                 # Шаблон змінних середовища
├── .gitignore                   # Перелік файлів і папок, що ігноруються Git
├── docker-compose.yml           # Конфігурація контейнера PostgreSQL
├── package.json                 # Опис проєкту, залежності та npm-скрипти
├── package-lock.json            # Зафіксовані версії залежностей
├── prisma.config.ts             # Конфігурація Prisma CLI (шлях до схеми, міграцій та datasource)
├── vitest.config.js             # Конфігурація тестового середовища Vitest
└── README.md                    # Основна документація проєкту
```

### Коротке пояснення організації каталогів

* **`docs/`** — містить супутню документацію курсового проєкту: вимоги, опис схеми бази даних (`scheme.md`) та аналітичні запити.

* **`prisma/`** — відповідає за структуру бази даних: послідовні SQL-міграції та декларативну схему `schema.prisma`.

* **`src/`** — основний вихідний код застосунку:
  * **`repositories/`** — ізолює роботу з базою даних від бізнес-логіки; відповідає за CRUD-операції, пошук із пагінацією та песимістичне блокування записів (`FOR UPDATE`) у транзакціях.
  * **`service/`** — реалізує бізнес-правила предметної області (перевірка конфліктів розкладу, заборона видалення лікарів/пацієнтів із майбутніми записами, контроль життєвого циклу лікування).
  * **`utils/` та `errors/`** — забезпечують єдину валідацію вхідних даних і стандартизовану обробку помилок.
  * **`db.js`, `seed.js`, `check.js`** — підключення до БД, скрипт початкового заповнення даними та перевірка працездатності з'єднання.

* **`test/`** — містить автоматизовані тести Vitest, поділені на модульні тести валідації/сервісів із моками (`integration/`) та інтеграційні тести на реальній тестовій БД PostgreSQL (`unit/`).

## API сервісного шару

Застосунок не має HTTP-сервера, тому API — це функції з `src/service/`.

### API прийомів і лікування

| Функція | Призначення |
|---|---|
| `createAppointment(input)` | Запис на прийом разом із призначеннями (одна транзакція) |
| `addTreatment(appointmentId, { type })` | Додавання лікування до прийому |
| `updateTreatment(treatmentId, data)` | Зміна типу чи статусу лікування з блокуванням рядка |
| `getTreatment(treatmentId)` | Отримання лікування |
| `listTreatments(appointmentId)` | Список лікувань прийому |

### API лікарів і відділень

| Функція | Призначення |
|---|---|
| `searchDoctors(specialization, page, size)` | Пошук лікарів за спеціалізацією з пагінацією |
| `softDeleteDoctor(doctorId)` | М'яке видалення лікаря |
| `listDepartments()` | Список відділень |
| `getDepartment(departmentId)` | Отримання відділення |
| `createDepartment(input)` | Створення відділення |
| `updateDepartment(departmentId, data)` | Оновлення відділення |
| `deleteDepartment(departmentId)` | Жорстке видалення відділення без лікарів |
| `listDepartmentDoctors(departmentId)` | Лікарі відділення |
| `assignDoctor(doctorId, departmentId)` | Призначення лікаря у відділення |
| `unassignDoctor(doctorId, departmentId)` | Вилучення лікаря з відділення |

### API пацієнтів

| Функція | Призначення |
|---|---|
| `searchPatients(lastName, page, size)` | Пошук пацієнтів за прізвищем |
| `softDeletePatient(patientId)` | М'яке видалення пацієнта |

### Аналітичні запити

| Запит | Призначення |
|---|---|
| Рейтинг лікарів | Топ-5 лікарів за середньою оцінкою (мінімум 2 відгуки) |

Використовуються `JOIN`, `GROUP BY`, `HAVING`, агрегатні функції, CTE та `RANK`.

SQL і пояснення: [docs/queries-doctor-ratiing.md](docs/queries-doctor-ratiing.md). Щоб виконати запит, відкрийте консоль БД і вставте SQL:

```bash
docker compose exec postgres psql -U postgres -d hospital
```

### Приклади використання

```js
// Пошук лікарів
await searchDoctors("кардіо");

// Пошук пацієнтів
await searchPatients("тка");

// Запис на прийом
await createAppointment({
  patientId: 1,
  doctorId: 2,
  start: new Date("2027-02-10T10:00:00Z"),
  end: new Date("2027-02-10T11:00:00Z"),
  treatments: [{ type: "ЕхоКГ" }],
});

// Зміна статусу лікування
await updateTreatment(1, { status: "В процесі" });
```

Повний сценарій: [src/examples.js](src/examples.js). Запуск на щойно заповненій БД:

```bash
npm run seed
npx tsx src/examples.js
```

### Помилки

| Клас | Коли виникає |
|---|---|
| `ValidationError` | некоректні вхідні дані |
| `NotFoundError` | запис не знайдено або м'яко видалений |
| `ConflictError` | порушення бізнес-правила чи унікальності |