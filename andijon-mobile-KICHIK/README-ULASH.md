# Andijon Mobile — serverga ulash (5 daqiqa)

## Nima to'g'irlandi?
1. Admin endi hech qayerda ko'rinmaydi: menyuda, footerda link YO'Q.
2. Footerni 5 marta bosib admin ochish o'chirildi — buni mijoz tasodifan topib olardi.
3. Adminning yangi yashirin manzili:  /am-admin-7x9k2
   To'liq: https://SENING-DOMENING/am-admin-7x9k2
   Bu manzilni hech kimga bermang, Google ham uni ko'rmaydi (robots.txt + noindex).
4. Admin parol bilan himoyalangan. Parolsiz hech kim kira olmaydi.
5. Endi backend bor (server.js): mijozning buyurtma / servis arizasi endi faqat o'sha telefonning o'zida emas, serverda saqlanadi. Sen admin paneldan hamma mijozning arizasini ko'rasan.

## Serverga ulash — eng oson yo'l: Render (bepul)
1. Fayllarni GitHub-ga yukla (index.html, server.js, package.json, robots.txt)
2. render.com -> New -> Web Service -> GitHub repo-ni tanla
3. Environment Variables-ga qo'sh:
   ADMIN_PASSCODE = o'zing tanlagan kuchli parol (masalan Andijon2026!)
4. Deploy tugmasini bos. Tayyor linkni beradi: https://andijon-mobile.onrender.com
5. Admin: https://andijon-mobile.onrender.com/am-admin-7x9k2 -> parolni yozib kirasan.

## Oddiy hosting (Hostinger / Beget / Timeweb) bo'lsa:
- Agar hosting Node.js qo'llasa: hamma faylni yuklab, Start command: `node server.js`, ENV ga ADMIN_PASSCODE qo'y.
- Agar hosting faqat statik HTML qo'llasa (Node yo'q): faqat index.html ni yukla — sayt ishlaydi, lekin buyurtmalar har kimning o'z telefonida saqlanadi, serverda umumiy bo'lmaydi. Shuning uchun Node li hosting / Render tavsiya qilinadi.

## Muhim!
- Admin manzilini (+ parolni) hech qayerda, Instagram bio / Telegram da yozmang.
- Parolni unutib qo'ysang: hostingdagi Environment Variables dagi ADMIN_PASSCODE ni o'zgartir, qayta deploy qil.
- Birinchi kirishda: admin manzilda parol so'raydi. Serverda ADMIN_PASSCODE o'rnatilgan bo'lsa, o'sha parolni yozasan.
