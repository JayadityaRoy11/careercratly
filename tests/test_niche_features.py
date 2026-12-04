from app.services.ats_analyzer import analyze_resume_against_role
from app.services.india_checks import run_india_checks
from app.services.job_portals import build_portal_links

STRONG_INDIAN_RESUME = """
Priya Sharma | priya.sharma@gmail.com | +91 98765 43210
github.com/priyasharma | linkedin.com/in/priyasharma | kaggle.com/priyasharma
Summary: Aspiring Data Scientist skilled in Python, SQL and machine learning.
Education: B.Tech Computer Science, VIT Vellore, CGPA: 8.4/10 (2026)
Experience: Data Science Intern, Fractal Analytics (May-Jul 2025). Built churn model with XGBoost, F1 0.86.
Projects: Loan default prediction using scikit-learn and Pandas, accuracy 91% on 50k rows; deployed with Streamlit.
Skills: Python, SQL, Machine Learning, Pandas, NumPy, Statistics, scikit-learn, Matplotlib, EDA
Certifications: NPTEL Introduction to Machine Learning (Elite), Coursera Machine Learning Specialization
Achievements: Smart India Hackathon 2024 finalist; Kaggle competition top 10%.
"""

WEAK_RESUME = """
Rahul. Date of Birth: 01/01/2003. Father's name: X. Marital status: single.
Skills: Python. Declaration: I hereby declare the above is true.
"""


def test_india_checks_reward_indian_recruiter_signals():
    strong = run_india_checks(STRONG_INDIAN_RESUME, pages=1)
    weak = run_india_checks(WEAK_RESUME, pages=1)
    assert strong["score"] > 0.8
    assert weak["score"] < 0.3
    by_id = {c["id"]: c for c in strong["checks"]}
    assert by_id["contact"]["passed"]
    assert by_id["academics"]["passed"]
    assert by_id["links"]["passed"]
    weak_ids = {c["id"]: c for c in weak["checks"]}
    assert not weak_ids["personal_details"]["passed"]


def test_ats_includes_india_component_and_niche_roles():
    result = analyze_resume_against_role(text=STRONG_INDIAN_RESUME, target_role="Data Scientist", pages=1)
    assert "india_hiring_standards" in result["components"]
    assert result["india_checks"]["checks"]
    assert result["score"] >= 70
    weak = analyze_resume_against_role(text=WEAK_RESUME, target_role="Data Scientist", pages=1)
    assert weak["score"] < result["score"]
    for role in ["Data Analyst", "Machine Learning Engineer", "AI Engineer", "Generative AI Engineer", "MLOps Engineer"]:
        assert analyze_resume_against_role(text=STRONG_INDIAN_RESUME, target_role=role)["target_role"] == role


def test_portal_links_cover_indian_sites():
    links = {item["id"]: item["url"] for item in build_portal_links(role="Data Scientist", location="Bengaluru")}
    assert links["naukri"] == "https://www.naukri.com/data-scientist-jobs-in-bangalore"
    assert links["internshala"].startswith("https://internshala.com/jobs/keywords-data-scientist")
    assert "linkedin.com/jobs/search" in links["linkedin"]
    intern = {i["id"]: i["url"] for i in build_portal_links(role="Data Analyst", employment_type="internship")}
    assert intern["internshala"] == "https://internshala.com/internships/keywords-data-analyst"


def test_portals_endpoint(client):
    response = client.get("/api/jobs/portals", params={"role": "Machine Learning Engineer", "location": "Pune"})
    assert response.status_code == 200
    assert len(response.json()["items"]) >= 8


def test_subscriber_flow(client):
    bad = client.post("/api/subscribers", json={"name": "Asha", "email": "asha@example.com", "phone": "12345", "consent": True})
    assert bad.status_code == 422
    no_consent = client.post("/api/subscribers", json={"name": "Asha", "email": "asha@example.com", "phone": "9876543210", "consent": False})
    assert no_consent.status_code == 400

    created = client.post(
        "/api/subscribers",
        json={"name": "Asha Verma", "email": "Asha@Example.com", "phone": "+91 98765-43210", "consent": True, "language": "hi"},
    )
    assert created.status_code == 200
    sub = created.json()
    assert sub["email"] == "asha@example.com"
    assert sub["phone"] == "+919876543210"
    sub_id = sub["id"]

    early = client.post(f"/api/subscribers/{sub_id}/notify")
    assert early.status_code == 400

    updated = client.patch(
        f"/api/subscribers/{sub_id}/profile",
        json={"target_role": "Data Scientist", "location": "Bengaluru", "skills": ["Python", "SQL"], "missing_skills": ["Statistics"]},
    )
    assert updated.status_code == 200
    # first analysis triggers an automatic digest (background task runs within TestClient)
    history = client.get(f"/api/subscribers/{sub_id}/notifications").json()
    assert len(history) == 1
    assert history[0]["trigger"] == "first_analysis"
    assert history[0]["status"] == "preview"
    assert history[0]["payload"]["jobs"]
    assert "नमस्ते" in history[0]["body_text"]

    manual = client.post(f"/api/subscribers/{sub_id}/notify")
    assert manual.status_code == 200
    assert manual.json()["payload"]["portals"]

    assert client.delete(f"/api/subscribers/{sub_id}").json() == {"deleted": True}
    assert client.get(f"/api/subscribers/{sub_id}").status_code == 404
