"""Rôles, cloisonnement et règle F-SEC-05 (§ 5, § 10, § 11.2-11.4, § 11.6)."""
import json

import pytest

from api.models import Job

from .conftest import API, ask, make_user

pytestmark = pytest.mark.django_db

ADMIN_ONLY_KEYS = ("repli_cause", "trace", "admin_trace", "events", "llm_calls")


@pytest.mark.parametrize("field", ["user_role", "role", "is_admin"])
def test_role_envoye_par_le_client_refuse(visitor, field):
    response, _ = ask(visitor, "Quelle est la durée de la thèse ?", **{field: "admin"})
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "forbidden_field"
    assert not Job.objects.exists()
    created = visitor.post(f"{API}/conversations", {field: "admin"}, format="json")
    assert created.status_code == 400


def test_role_calcule_cote_serveur(visitor, admin, reader_account):
    for c, expected in ((visitor, "reader"), (admin, "admin"), (reader_account, "reader")):
        response, _ = ask(c, "Quelle est la durée de la thèse ?")
        assert Job.objects.get(pk=response.json()["job_id"]).user_role == expected


def test_trace_admin_reservee(visitor, admin):
    response, _ = ask(visitor, "Master AIDC ?")
    job_id = response.json()["job_id"]
    forbidden = visitor.get(f"{API}/admin/jobs/{job_id}/trace")
    assert forbidden.status_code == 403 and forbidden.json()["error"]["code"] == "forbidden"
    assert visitor.get(f"{API}/admin/jobs").status_code == 403

    trace = admin.get(f"{API}/admin/jobs/{job_id}/trace")
    assert trace.status_code == 200
    data = trace.json()
    assert data["repli_cause"] == "aucune_sous_question_valide"
    assert data["user_role"] == "reader" and data["question"] == "Master AIDC ?"
    assert data["sub_results"]["q1"]["status"] == "insuffisant"

    listing = admin.get(f"{API}/admin/jobs?state=done&limit=10").json()
    assert listing[0]["job_id"] == job_id and listing[0]["status"] == "je_ne_sais_pas"
    assert admin.get(f"{API}/admin/jobs?state=nope").status_code == 400


def test_admin_non_identifie_401(client):
    response = client.get(f"{API}/admin/jobs")
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "authentication_required"


def test_reponse_publique_sans_infos_admin(visitor):
    """Un repli ne doit rien révéler : ni cause, ni trace, ni détail des sous-questions."""
    response, conv = ask(visitor, "Master AIDC ?")
    job = visitor.get(f"{API}/jobs/{response.json()['job_id']}").json()
    conversation = visitor.get(f"{API}/conversations/{conv}").json()
    for payload in (job, conversation):
        text = json.dumps(payload)
        for key in ADMIN_ONLY_KEYS:
            assert f'"{key}"' not in text, key
        assert "aucune_sous_question_valide" not in text
    assert job["answer"]["sub_questions"] == [
        {"id": "q1", "text": "Master AIDC ?", "status": "insuffisant"}]
    assert job["answer"]["degraded"] is False


def test_cloisonnement_entre_visiteurs(visitor, other_visitor):
    response, conv = ask(visitor, "Quelle est la durée de la thèse ?")
    job_id = response.json()["job_id"]
    assert other_visitor.get(f"{API}/conversations/{conv}").status_code == 404
    assert other_visitor.delete(f"{API}/conversations/{conv}").status_code == 404
    assert other_visitor.get(f"{API}/jobs/{job_id}").status_code == 404
    assert other_visitor.get(f"{API}/jobs/{job_id}/events").status_code == 404
    again, _ = ask(other_visitor, "Question ?", conv)
    assert again.status_code == 404
    assert other_visitor.get(f"{API}/conversations").json() == []


def test_admin_ne_voit_que_ses_conversations(visitor, admin):
    _, conv = ask(visitor, "Quelle est la durée de la thèse ?")
    assert admin.get(f"{API}/conversations/{conv}").status_code == 404
    assert admin.get(f"{API}/conversations").json() == []


def test_sans_identification_401(client):
    for method, path in (("get", "/conversations"), ("post", "/conversations"), ("get", "/me")):
        response = getattr(client, method)(f"{API}{path}")
        assert response.status_code == 401, path
        assert response.json()["error"]["code"] == "authentication_required"


def test_visiteur_inconnu_ou_invalide_401(client, db):
    for value in ("pas-un-uuid", "8d8d39aa-0000-4000-8000-000000000000"):
        client.credentials(HTTP_X_VISITOR_ID=value)
        response = client.get(f"{API}/conversations")
        assert response.status_code == 401
        assert response.json()["error"]["code"] == "invalid_visitor"


def test_jwt_prioritaire_sur_visiteur(visitor, admin):
    """Avec les deux en-têtes, le JWT l'emporte : on agit en tant qu'admin."""
    token = admin._credentials["HTTP_AUTHORIZATION"]
    visitor.credentials(HTTP_X_VISITOR_ID=visitor.visitor_id, HTTP_AUTHORIZATION=token)
    me = visitor.get(f"{API}/me").json()
    assert me["role"] == "admin" and me["is_authenticated"] is True


def test_jwt_invalide_401_meme_avec_visiteur(visitor):
    visitor.credentials(HTTP_X_VISITOR_ID=visitor.visitor_id, HTTP_AUTHORIZATION="Bearer abc.def.ghi")
    response = visitor.get(f"{API}/me")
    assert response.status_code == 401 and response.json()["error"]["code"] == "token_invalid"


def test_aucun_endpoint_ne_modifie_le_role(reader_account):
    """Pas d'inscription ni de promotion par l'API : le compte reste reader."""
    from django.contrib.auth.models import User
    response, _ = ask(reader_account, "Quelle est la durée de la thèse ?", role="admin")
    assert response.status_code == 400
    assert User.objects.get(username="lecteur1").profile.role == "reader"
    assert reader_account.get(f"{API}/me").json()["role"] == "reader"


def test_nouvel_utilisateur_reader_par_defaut(db):
    assert make_user("nouveau").profile.role == "reader"
