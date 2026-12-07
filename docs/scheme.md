
```mermaid
erDiagram
    Department {
        int department_id PK
        string name
        string building
        string floor
    }

    Doctor {
        int doctor_id PK
        string first_name
        string last_name
        string specialization
        string phone UK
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
    }

    Appointment {
        int appointment_id PK
        int patient_id FK "UQ1"
        int doctor_id FK "UQ2"
        datetime appointment_date "UQ1, UQ2"
        datetime appointment_end
        string diagnosis
        string status
    }

    Treatment {
        int treatment_id PK
        int appointment_id FK
        string type
        string details
        string status
    }

    Department ||--|{ Doctor_Department : "включає"
    Doctor ||--|{ Doctor_Department : "працює"
    Doctor ||--o{ Appointment : "проводить"
    Patient ||--o{ Appointment : "записується"
    Appointment ||--o{ Treatment : "призначає"
```
