---
title: Emails
date: 2026-12-21
tags: [park-o-top, email, contact]
aliases: [Contact form]
---

![Emails](assets/banners/10-email.svg)

# Emails

The site sends **one kind of email**: the messages of the contact form (`form.php`), sent to the team.
It sends no email to users (no confirmation, no password reset).

![Contact form: checked, rate limited, then sent by SMTP, or kept in a JSON file when there is no SMTP or sending fails](assets/diagrams/contact-mail.svg)

## The flow

```mermaid
flowchart TB
    F["form.php<br/>name, email, type, subject, message"] -->|POST + CSRF token| C["PHP/formCheck.php"]
    C --> V{"Valid?<br/>CSRF · 5 per hour · fields"}
    V -->|no| E["Back to the form<br/>with the reason"]
    V -->|yes| S{"SMTP_HOST, SMTP_USER and<br/>CONTACT_RECIPIENT set?"}
    S -->|yes| M["PHPMailer → SMTP"]
    M -->|sent| OK["Back to the form:<br/>« Merci pour votre confiance… »"]
    M -->|error| J
    S -->|no| J["Append to<br/>CONTACT_FALLBACK_FILE (JSON)"]
    J --> OK
```

## The checks

| Field | Rule |
|---|---|
| First name, last name | Letters, spaces, hyphens and apostrophes (`valid_name()`), 40 characters at most |
| Email | `FILTER_VALIDATE_EMAIL` |
| Type | *Problème*, *Question* or *Suggestion* |
| Subject | Not empty, 40 characters at most |
| Message | Not empty, 500 characters at most |

Plus the CSRF token and a limit of **5 messages per address per hour**. When a field is wrong, the form comes back filled in, with the list of problems.

## The email

| Part | Value |
|---|---|
| From | `SMTP_FROM` (or `SMTP_USER`), name *Park'O Top* |
| To | `CONTACT_RECIPIENT` only |
| Reply-To | The visitor, so *Reply* answers them directly |
| Subject | `Park'O Top : <type> - <subject>` |
| Body | HTML (escaped with `e()`) and a plain-text copy, UTF-8 |

The visitor's address is never put in *From*: mail servers would reject it (SPF, DMARC), and the site would look like it sends mail for any domain.

## SMTP settings

| Variable | Example | Notes |
|---|---|---|
| `SMTP_HOST` | `smtp.gmail.com` | |
| `SMTP_PORT` | `465` | 465 uses SMTPS (TLS from the start); any other port uses STARTTLS |
| `SMTP_USER` | `team@example.com` | |
| `SMTP_PASSWORD` | | For Gmail, an [app password](https://myaccount.google.com/apppasswords) (needs 2-step verification) |
| `SMTP_FROM` | `team@example.com` | Optional, defaults to `SMTP_USER` |
| `CONTACT_RECIPIENT` | `team@example.com` | Who receives the messages |

## Without SMTP

If SMTP is not configured, or sending fails (wrong password, server down), the message is appended to `CONTACT_FALLBACK_FILE` (`/var/www/storage/contact-messages.json` by default). The visitor sees the same thanks message; the reason of a failure is written to the container log.

```bash
docker compose exec app cat /var/www/storage/contact-messages.json
docker compose logs app | grep "Contact email not sent"
```

> [!TIP]
> The file is in the `app-storage` volume, outside the web root, so it is never served by Apache and survives rebuilds.

Related: [Configuration](12-configuration.md) · [Administration](08-administration.md#read-the-contact-messages) · [Security](06-security.md)
