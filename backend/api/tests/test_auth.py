"""Endpoints publics, connexion, rafraîchissement et commande create_admin."""
import pytest
from django.core.management import CommandError, call_command

from .conftest import API, make_user

pytestmark = pytest.mark.django_db


def test_health(client):
    data = client.get(f"{API}/health").json()
    assert data == {"status": "ok", "rag_ready": True, "llm_backend": "FakeAgenticRAG",
                    "search_mode": "fake"}


def test_health_ignore_un_en_tete_invalide(client):
    client.credentials(HTTP_X_VISITOR_ID="nimporte-quoi", HTTP_AUTHORIZATION="Bearer x")
    assert client.get(f"{API}/health").status_code == 200


def test_visitor(client):
    response = client.post(f"{API}/visitor")
    assert response.status_code == 201 and len(response.json()["visitor_id"]) == 36


def test_corpora(client):
    data = client.get(f"{API}/corpora").json()
    assert data == [
        {"id": "fstbm", "label": "FST Béni Mellal (règlements, guides)", "documents": 4,
         "chunks": 44},
        {"id": "ocr", "label": "Bulletins officiels (PDF scannés, OCR)", "documents": 3,
         "chunks": 981},
    ]


def test_me_visiteur(visitor):
    assert visitor.get(f"{API}/me").json() == {"id": None, "username": None, "role": "reader",
                                               "is_authenticated": False}


def test_login_refresh_et_me(client):
    user = make_user("admin.fstbm", "admin")
    response = client.post(f"{API}/auth/login",
                           {"username": "admin.fstbm", "password": "s3cret-Passw0rd"}, format="json")
    assert response.status_code == 200
    data = response.json()
    assert data["user"] == {"id": user.id, "username": "admin.fstbm", "role": "admin",
                            "is_authenticated": True}

    refreshed = client.post(f"{API}/auth/refresh", {"refresh": data["refresh"]}, format="json")
    assert refreshed.status_code == 200 and refreshed.json()["access"]

    client.credentials(HTTP_AUTHORIZATION=f"Bearer {refreshed.json()['access']}")
    assert client.get(f"{API}/me").json()["role"] == "admin"


def test_login_invalide(client):
    make_user("lecteur1")
    response = client.post(f"{API}/auth/login", {"username": "lecteur1", "password": "faux"},
                           format="json")
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "invalid_credentials"
    missing = client.post(f"{API}/auth/login", {"username": "lecteur1"}, format="json")
    assert missing.status_code == 400


def test_login_ne_permet_pas_de_choisir_son_role(client):
    make_user("lecteur1")
    response = client.post(f"{API}/auth/login", {"username": "lecteur1",
                                                 "password": "s3cret-Passw0rd", "role": "admin"},
                           format="json")
    assert response.status_code == 400 and response.json()["error"]["code"] == "forbidden_field"


def test_refresh_invalide(client):
    response = client.post(f"{API}/auth/refresh", {"refresh": "abc"}, format="json")
    assert response.status_code == 401 and response.json()["error"]["code"] == "token_invalid"


def test_404_json(client):
    response = client.get("/api/v1/inexistant")
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"


def test_create_admin():
    make_user("chef")
    call_command("create_admin", "chef")
    from django.contrib.auth.models import User
    assert User.objects.get(username="chef").profile.role == "admin"
    call_command("create_admin", "chef", "--revoke")
    assert User.objects.get(username="chef").profile.role == "reader"
    with pytest.raises(CommandError):
        call_command("create_admin", "inconnu")
