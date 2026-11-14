# 🌐 DevCompass: Global Tech Relocation & Purchasing Power Intelligence

> A full-stack SaaS platform designed to help software developers and computer science students make data-driven relocation and career decisions by analyzing global salaries, cost of living, tuition costs, and normalized purchasing power.

---

## 🚀 Project Overview
DevCompass aggregates and cross-references thousands of global records (including Stack Overflow Developer survey data, cost of living indices, and international education metrics) to calculate a normalized **0–100 Purchasing Power Score**. 

Whether you are a senior engineer looking to optimize your net savings abroad or a student planning your higher education and career trajectory, DevCompass provides granular financial insights tailored to your persona.

---

## 🛠️ Tech Stack & Architecture

### **1. Data Pipeline & EDA (Sprint 1)**
* **Language & Libraries:** Python, Pandas, NumPy, Seaborn, Matplotlib.
* **Functionality:** Cleaned 47,505 records, merged Stack Overflow salary data with Numbeo Cost of Living and education datasets, and ran exploratory data analysis to generate purchasing power metrics.

### **2. Backend & REST API (Sprint 2)**
* **Framework:** Laravel 12 (PHP 8.5).
* **Database:** MySQL Community Server 8.0 (managed via Eloquent ORM, foreign key relationships, and batch database seeding).
* **API Endpoints:** Exposes high-performance JSON endpoints calculating real-time aggregated metrics and normalization scores.

### **3. Frontend Dashboard (Sprint 3)**
* **Framework:** React + Vite.
* **Styling & UI:** Tailwind CSS, Lucide Icons.
* **Functionality:** Responsive dark-mode dashboard displaying global developer rankings, median salaries, and cost-of-living breakdowns.

---

## 📂 Project Structure

```text
DEVCAMPUS/
├── backend/            # Laravel 12 REST API & MySQL Models
├── frontend/           # React + Vite Dashboard SPA
├── data_pipeline/      # Python Pandas scripts & Jupyter Notebooks
└── README.md           # Project Documentation