# Схема бази даних

Система зберігає інформацію про пацієнтів, лікарів, відділення, прийоми, лікування та відгуки. Схема визначена в `prisma/schema.prisma`, а стан бази відтворюється з міграцій у папці `prisma/migrations/`.

```mermaid
erDiagram
    Department {
        int department_id PK
        string name UK
        string building
        int floor
    }

    Doctor {
        int doctor_id PK
        string first_name
        string last_name
        string specialization
        string phone UK
        datetime deleted_at "NULL"
    }

    Doctor_Department {
        int doctor_id PK, FK
        int department_id PK, FK
    }

    Patient {
        int patient_id PK
        string first_name
        string last_name
        date date_of_birth
        string phone UK
        string email UK
        datetime deleted_at "NULL"
    }

    Appointment {
        int appointment_id PK
        int patient_id FK "UQ1"
        int doctor_id FK "UQ2"
        datetime appointment_date "UQ1, UQ2"
        datetime appointment_end
        string diagnosis "NULL"
        string status
        int version
    }

    Treatment {
        int treatment_id PK
        int appointment_id FK
        string type
        string status
    }

    Review {
        int review_id PK
        int appointment_id FK
        int rating
        string comment "NULL"
    }

    Department ||--|{ Doctor_Department : "включає"
    Doctor ||--|{ Doctor_Department : "працює"
    Doctor ||--o{ Appointment : "проводить"
    Patient ||--o{ Appointment : "записується"
    Appointment ||--o{ Treatment : "призначає"
    Appointment ||--o{ Review : "отримує"
```

## Таблиці

Усі стовпці обов'язкові (`NOT NULL`), крім явно позначених як `NULL`. Для зовнішніх ключів `appointments`, `treatments` і `doctor_departments` використано `ON DELETE NO ACTION`, для `review` — `ON DELETE RESTRICT`.

### departments — відділення

| Стовпець | Тип | Обмеження і призначення |
|---|---|---|
| department_id | SERIAL | PK, ідентифікатор відділення |
| name | VARCHAR(100) | UNIQUE, назва відділення |
| building | VARCHAR(200) | корпус |
| floor | INTEGER | поверх |

### doctors — лікарі

| Стовпець | Тип | Обмеження і призначення |
|---|---|---|
| doctor_id | SERIAL | PK, ідентифікатор лікаря |
| first_name | VARCHAR(100) | ім'я |
| last_name | VARCHAR(100) | прізвище |
| specialization | VARCHAR(200) | спеціалізація |
| phone | VARCHAR(20) | UNIQUE, телефон |
| deleted_at | TIMESTAMP(6) | NULL для активного лікаря; час м'якого видалення |

### doctor_departments — лікарі і відділення (зв'язна таблиця)

| Стовпець | Тип | Обмеження і призначення |
|---|---|---|
| doctor_id | INTEGER | частина PK, FK → doctors.doctor_id |
| department_id | INTEGER | частина PK, FK → departments.department_id |

Складений PK `(doctor_id, department_id)`.

### patients — пацієнти

| Стовпець | Тип | Обмеження і призначення |
|---|---|---|
| patient_id | SERIAL | PK, ідентифікатор пацієнта |
| first_name | VARCHAR(100) | ім'я |
| last_name | VARCHAR(100) | прізвище |
| date_of_birth | DATE | дата народження |
| phone | VARCHAR(20) | UNIQUE, телефон |
| email | VARCHAR(100) | UNIQUE, пошта |
| deleted_at | TIMESTAMP(6) | NULL для активного пацієнта; час м'якого видалення |

### appointments — прийоми

| Стовпець | Тип | Обмеження і призначення |
|---|---|---|
| appointment_id | SERIAL | PK, ідентифікатор прийому |
| patient_id | INTEGER | FK → patients.patient_id, UNIQUE разом з appointment_date |
| doctor_id | INTEGER | FK → doctors.doctor_id, UNIQUE разом з appointment_date |
| appointment_date | TIMESTAMP(6) | початок прийому |
| appointment_end | TIMESTAMP(6) | кінець прийому; CHECK: більше за appointment_date |
| diagnosis | TEXT | NULL, діагноз може бути невідомий |
| status | VARCHAR(50) | CHECK: `Заплановано`, `Завершено`, `Скасовано` |
| version | INTEGER | номер версії для оптимістичного блокування, за замовчуванням 1 |

### treatments — лікування

| Стовпець | Тип | Обмеження і призначення |
|---|---|---|
| treatment_id | SERIAL | PK, ідентифікатор лікування |
| appointment_id | INTEGER | FK → appointments.appointment_id |
| type | VARCHAR(100) | тип лікування |
| status | VARCHAR(50) | CHECK: `Заплановано`, `В процесі`, `Завершено`, `Скасовано` |

### review — відгуки про прийоми

| Стовпець | Тип | Обмеження і призначення |
|---|---|---|
| review_id | SERIAL | PK, ідентифікатор відгуку |
| appointment_id | INTEGER | FK → appointments.appointment_id (`ON DELETE RESTRICT`, `ON UPDATE CASCADE`) |
| rating | INTEGER | оцінка прийому |
| comment | TEXT | NULL, текстовий коментар не обов'язковий |

Відгук належить конкретному прийому, а не лікареві: лікаря й пацієнта можна отримати через `appointments`. До одного прийому можна залишити кілька відгуків. Рейтинг лікаря рахується запитом (`docs/queries-doctor-ratiing.md`), а не зберігається окремим стовпцем.

## Індекси

| Індекс | Стовпці | Призначення |
|---|---|---|
| appointments_patient_id_appointment_date_key | appointments (patient_id, appointment_date) UNIQUE | один пацієнт не має двох прийомів з однаковим початком |
| appointments_doctor_id_appointment_date_key | appointments (doctor_id, appointment_date) UNIQUE | лікар не має двох прийомів з однаковим початком |
| appointments_status_idx | appointments (status) | фільтр за статусом |
| review_appointment_id_idx | review (appointment_id) | з'єднання відгуків з прийомами в рейтингу лікарів |
| patients_phone_key, patients_email_key | patients (phone), patients (email) UNIQUE | пошук і унікальність контактів |
| doctors_phone_key | doctors (phone) UNIQUE | унікальність телефону |
| departments_name_key | departments (name) UNIQUE | унікальність назви |

Індекси `appointments_appointment_date_idx`, `appointments_status_appointment_date_idx`, `doctor_departments_department_id_idx`, `doctors_specialization_idx`, `patients_last_name_first_name_idx`, `treatments_appointment_id_idx` створені міграцією `add_indexes`.

## Рішення щодо дизайну

**3НФ.** Кожен факт зберігається в таблиці своєї сутності. Прізвище пацієнта лежить лише в `patients`, а `appointments` містить тільки посилання. Назва відділення лежить у `departments`, а `doctor_departments` зберігає лише пари. Відгук посилається лише на прийом, тому лікар і пацієнт у `review` не дублюються.

**Видалення.** Пацієнта й лікаря позначають через `deleted_at`, щоб їхні прийоми й лікування лишались для звітів. Жорстке видалення застосовується лише до скасованих прийомів разом з їхніми лікуваннями в одній транзакції. Прийом із відгуками видалити не можна (`RESTRICT`), доки відгуки не видалено.

**Обмеження БД.** CHECK-обмеження на статуси і час прийому додано вручну в міграції, бо Prisma не описує CHECK. UNIQUE-обмеження Prisma перетворює на унікальні індекси.
