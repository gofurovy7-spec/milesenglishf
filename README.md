# Bymiles IELTS Pro — Deploy qilish yo'riqnomasi

## 5 qadam, 15 daqiqa

---

## 1-QADAM: Supabase (bepul)

1. **supabase.com** ga kiring → "Start for free"
2. Yangi project yarating (istalgan nom)
3. **SQL Editor** → "New query" → `supabase_schema.sql` faylidagi kodni yapishtirib "Run" bosing
4. **Settings → API** sahifasidan quyidagilarni nusxalab oling:
   - **Project URL** (masalan: `https://abcdefgh.supabase.co`)
   - **service_role** kalit (Secret ostida)

---

## 2-QADAM: Railway (bepul hosting)

1. **railway.app** ga kiring → GitHub bilan login
2. "New Project" → "Deploy from GitHub repo"
3. Bu papkani GitHub'ga yuklang (quyida ko'rsatilgan)
4. Railway avtomatik deploy qiladi

---

## 3-QADAM: GitHub'ga yuklash

```bash
# Terminal ochib shu papkada:
git init
git add .
git commit -m "Bymiles IELTS Pro"
git branch -M main
git remote add origin https://github.com/USERNAME/bymiles-ielts.git
git push -u origin main
```

GitHub'da yangi repo yarating: github.com/new

---

## 4-QADAM: Environment Variables (Railway)

Railway dashboard → sizning projekt → "Variables" tab:

```
ANTHROPIC_API_KEY=sk-ant-xxxxxxxxxxxxxxxx
SUPABASE_URL=https://xxxxxxxx.supabase.co
SUPABASE_SERVICE_KEY=eyxxxxxxxxxxxxxxxx
ADMIN_EMAIL=gofurovy7@gmail.com
ADMIN_PASSWORD=KUCHLI_PAROL_YOZING
JWT_SECRET=bymiles_jwt_secret_2024_xxxxxxxxxxx
KEY_HMAC_SECRET=BYMLx9k2m7p4
PORT=3000
```

**Anthropic API key:** console.anthropic.com → API Keys

---

## 5-QADAM: Sayt tayyor!

Railway sizga URL beradi: `https://bymiles-ielts-production.up.railway.app`

- **Asosiy sayt:** `https://sizning-url.railway.app`
- **Admin panel:** `https://sizning-url.railway.app/admin.html`

---

## Admin panel ishlatish

1. `yourdomain.com/admin.html` ga kiring
2. Email: `gofurovy7@gmail.com`
3. Parol: `.env` da ADMIN_PASSWORD ga yozgan narsa

**Kalit yaratish:**
- Dashboard → "Kalit yaratish"
- Kredit (20/50/100/200) va kun (7/14/30/60/90) tanlang
- "Yaratish" → kalitlarni nusxalab foydalanuvchilarga yuboring

---

## Narx strategiyasi

| Paket | Kalit turi | Narx |
|-------|-----------|------|
| Sinov | 20 kredit, 7 kun | 10,000 so'm |
| Asosiy | 50 kredit, 30 kun | 25,000 so'm |
| Premium | 100 kredit, 30 kun | 40,000 so'm |
| Pro | 200 kredit, 90 kun | 70,000 so'm |

1 ta tekshirish = 1 kredit

---

## Muhim

- Foydalanuvchi tarixi **faqat foydalanuvchining o'z browserida** saqlanadi
- Server foydalanuvchi ma'lumotlarini **saqlamaydi**
- Anthropic API kaliti **serverda**, browserda ko'rinmaydi
