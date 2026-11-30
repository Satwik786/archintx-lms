from fastapi import APIRouter, Depends, Request
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import settings
from ..database import get_db
from ..deps import current_user
from ..errors import AppError
from ..models import Role, User
from .. import ratelimit
from ..schemas import LoginIn, ProfileUpdate, RegisterIn, TokenOut, UserOut
from ..security import create_access_token, hash_password, verify_password

router = APIRouter(prefix="/auth", tags=["Auth"])


def get_role(db: Session, name: str) -> Role:
    role = db.scalar(select(Role).where(Role.name == name))
    if not role:
        role = Role(name=name)
        db.add(role)
        db.flush()
    return role


def _token(user: User) -> TokenOut:
    return TokenOut(access_token=create_access_token(user.id, user.role),
                    expires_in=settings.access_token_expire_minutes * 60, user=UserOut.model_validate(user))


def _authenticate(db: Session, email: str, password: str, request: Request) -> User:
    key = f"{email.lower()}|{request.client.host if request.client else '-'}"
    ratelimit.check(key)
    user = db.scalar(select(User).where(User.email == email.lower()))
    if not user or not verify_password(password, user.password_hash):
        ratelimit.record_failure(key)
        raise AppError(401, "invalid_credentials", "Incorrect email or password.")
    if not user.is_active:
        raise AppError(403, "account_disabled", "This account has been deactivated. Contact an administrator.")
    ratelimit.clear(key)
    return user


@router.post("/register", response_model=TokenOut, status_code=201, summary="Create a student account")
def register(body: RegisterIn, db: Session = Depends(get_db)):
    email = body.email.lower()
    if db.scalar(select(User.id).where(User.email == email)):
        raise AppError(409, "email_taken", "An account with this email already exists.")
    user = User(name=body.name, email=email, password_hash=hash_password(body.password), role_id=get_role(db, "student").id)
    db.add(user)
    db.commit()
    db.refresh(user)
    return _token(user)


@router.post("/login", response_model=TokenOut, summary="Authenticate and receive a JWT")
def login(body: LoginIn, request: Request, db: Session = Depends(get_db)):
    return _token(_authenticate(db, body.email, body.password, request))


@router.post("/token", include_in_schema=True, summary="OAuth2 form login (used by Swagger 'Authorize')")
def token_form(request: Request, form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = _authenticate(db, form.username, form.password, request)
    return {"access_token": create_access_token(user.id, user.role), "token_type": "bearer"}


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(current_user)):
    return user


@router.put("/me", response_model=UserOut, summary="Update own profile / change password")
def update_me(body: ProfileUpdate, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if body.name:
        user.name = body.name.strip()
    if body.new_password:
        if not verify_password(body.current_password or "", user.password_hash):
            raise AppError(400, "wrong_password", "Current password is incorrect.")
        user.password_hash = hash_password(body.new_password)
    db.commit()
    return user
