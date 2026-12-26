# Pilot test on a real Android phone

Do this once on your own phone with made-up data, before any shop uses the app. It takes about 45 minutes.
Printing is a preview on screen only; no real printer is supported yet.

**You need:** an Android phone with internet and Google Drive, a second phone with a UPI app, your shop's UPI ID, pen and paper.

**If a step fails:** stop, take a screenshot, note the step number (for example 4.3) and report it. After a fix, repeat that whole
section, then section 1, because every fix arrives as an update.

## Results

| Section | Pass / Fail | Date | App version | Notes |
|---|---|---|---|---|
| Phone model and Android version | | | | |
| 1 Update keeps data | | | | |
| 2 ₹ amount | | | | |
| 3 Walk-in | | | | |
| 4 UPI ₹1 | | | | |
| 5 Backup and restore | | | | |
| 6 PIN and cancel | | | | |

The app is ready for a shop only when every row says Pass **and** the signing key backup is checked (last section).

## 0c. Sign-up and licence (new in 1.5.0)

- [ ] A phone that already has the app: back up, then update. Bills and customers are the same. The sign-up screen has **Later**, and the banner says 30 days.
- [ ] A phone without the app: install. Nothing opens before a mobile number is given. Then the banner says 14 days or 100 bills.
- [ ] The number is on `connect2soft.com/admin`, **Sign-ups**. Tap it, **Make a licence**.
- [ ] Scan the QR with **Enter code**, **Scan code**. The banner disappears. Write down whether the camera read it at once: ______
- [ ] Type the same code on a second phone: refused.
- [ ] Aeroplane mode: billing goes on as before.
- [ ] Admin: **Pause**. Start a bill on the phone, leave the app and come back, **Settings**, **Check again**. The started bill can be saved. Then 5 new bills, not more. Day-end, credit, reports and backup open.
- [ ] Admin: **Resume**. **Check again**. Full use, nothing is missing.
- [ ] Hindi and Tamil: read the sign-up screen, the banner and the licence card.

## 0b. Connect2Soft cloud (new in 1.4.0)

- [ ] On `connect2soft.com/admin`, tap **Add a shop**. Name it "TEST ...". A code appears.
- [ ] On the phone: **Settings**, **Connect2Soft cloud**, **Turn on cloud copy** (a licensed phone needs no second code). Read what is shared, tap **I agree, join**.
- [ ] Write the 20-letter recovery code on paper.
- [ ] Make a bill, tap **Send now**. The bill and the same total are on the admin page. The customer's name is not.
- [ ] Turn the internet off. Make a bill: just as fast as before. Turn it on again.
- [ ] Leave the app closed until after 7:00 pm. The admin page shows a new "Last sent" time. Write down how late it was: ______
- [ ] Next morning: the admin page shows yesterday complete. **Day-end** on the phone shows the same sales, cash and UPI.
- [ ] Some phones (Xiaomi, Vivo, Oppo, Realme) stop closed apps. If nothing was sent, allow "Autostart" for Connect2Soft in the phone settings and try again.
- [ ] Forgotten PIN: **Owner forgot the PIN** on the admin page, then **Forgot the PIN** in the app.
- [ ] Only with a second test phone: **Code for a new phone**, join, type the recovery code. All bills and customers are back, and the old phone says it is no longer joined.

## 0a. Customer QR, phone and WhatsApp (new in 1.3.0)

Use a second phone with WhatsApp as the customer. Take a screenshot at each 📷.

- [ ] Walk-in: Tomato > 1 kg > Pay > Save bill. Only four taps, nothing asks for a customer, and the bill has no customer QR. 📷
- [ ] 👤 > **Add customer** with the second phone's number. The name appears on a green strip in Billing. 📷
- [ ] Sell something for ₹100 or more on **Credit** and save. The bill shows the QR "Show this QR next time". 📷
- [ ] **WhatsApp** > **Yes**. The right chat opens with the bill typed in. Tap Send. 📷
- [ ] On the second phone, tap the link in the message. It shows the customer's QR. 📷
- [ ] New bill > 📷 > scan the QR on the second phone. Count the seconds: ______ (target: under 3). The name and due appear. 📷
- [ ] Remove with ✕. 👤 > type the **last 4 digits**. The customer is found with due, last visit and total purchase. 📷
- [ ] Pay > **Credit** without a customer: Save bill stays off.
- [ ] Aeroplane mode: scan and phone search still work.
- [ ] Phone settings > Connect2Soft > turn the camera off. 📷 now asks for the code under the QR, and typing it works. Turn it on again.
- [ ] Cancel the credit bill in Day-end. The customer's due, points and purchase go back down.
- [ ] **Analytics**: repeat customers, top customers, credit by age, not visited. 📷
- [ ] Back up, restore on another phone. The same QR still finds the customer, with the same points and WhatsApp choice.

## 0. Items and stock (new in 1.2.0)

- [ ] **Prices** → tap **Tomato**. "Sold so far" matches the bills you made.
- [ ] Choose **Add stock**, type 20, **Save**. **Left** is 20 minus what was sold today.
- [ ] Sell 1 kg of tomato. **Left** goes down by 1. Cancel that bill in Day-end: it goes back up.
- [ ] **Take out** 2 (spoiled). **Left** goes down by 2.
- [ ] **Delete item** on Lemon. It is gone from Billing. **Prices** → **Deleted items** → **Put back** returns it with its price.
- [ ] **Add item** Mango with total stock 10. Set its price. It appears in Billing with 10 left.
- [ ] **Analytics** → **All** shows the kg sold for each item.

## 1. Update from 1.0.0 keeps old data

1. If Connect2Soft is already on the phone, uninstall it. This deletes its data.
2. In Chrome open `https://connect2soft.com/app/downloads/connect2soft-billing-1.0.0.apk` and install it. If asked, allow installs
   from Chrome. If Play Protect asks, tap **Scan app**.
3. Open the app. "New update available" appears. Tap **Later**.
4. Make old data:
   - Bill 1: Tomato 2 kg, Cash. Total ₹60.
   - Bill 2: Onion 1 kg, **Credit**, new customer "Test Ravi", any 10-digit number starting with 9. Total ₹36.
   - **Credit** screen: open Test Ravi, collect ₹16 cash. Due becomes **₹20**.
   - **Prices** screen: change Potato's selling price to 40 and tap **Save today's prices**.
5. Open **Day-end**: Sales **₹96**, Bills **2**, cash in the box **₹76**. 📷
6. Close the app fully (swipe it away) and open it. Tap **Update**. If asked, turn on **Allow from this source**, go back and tap
   **Try again**. 📷 Confirm in Android's installer.
7. Open the app and check, with 📷 of each:
   - [ ] Day-end: Sales ₹96, Bills 2, cash in the box ₹76
   - [ ] Credit: Test Ravi, due ₹20
   - [ ] Prices: Potato is 40
   - [ ] Settings, at the bottom: a version higher than 1.0.0
8. - [ ] Make one more cash bill. It is **Bill no 3**.

## 2. ₹-amount billing

1. - [ ] Tomato (₹30/kg) > **₹ Amount** > **₹50** shows **Weigh: 1.667 kg**. 📷
2. - [ ] Tap **Add ₹50**, then **Pay**. The total is exactly **₹50**. Save as cash.
3. - [ ] Potato (₹40/kg) > ₹ Amount > type 35: **0.875 kg**, total ₹35.
4. - [ ] Lemon (sold by piece) has no ₹ Amount choice.

## 3. Walk-in customer

1. - [ ] Any item > Pay > **Cash** > Save bill, without choosing a customer. It saves.
2. - [ ] The same with **UPI**, and with **Split** (part cash, the rest UPI).
3. - [ ] With **Credit** and no customer, **Save bill** stays grey.

## 4. UPI QR with ₹1

1. Settings > UPI ID > type your real UPI ID > **Save**.
2. Tomato > ₹ Amount > type 1 > Add > Pay > **UPI**. A QR appears. 📷
3. - [ ] Scan it with the **second** phone. The UPI app shows your name and **₹1**. 📷
4. - [ ] Pay. The money arrives in your account.
5. - [ ] Save the bill. The bill shows a QR for ₹1. A cash bill shows no QR. 📷

Banks can refuse a QR payment to a personal UPI ID. If that happens, note the exact message and try a second UPI app.

## 5. Backup and restore

1. Settings > **Save a backup** > Google Drive. - [ ] The file is in Drive. 📷
2. Write down the last bill number and Test Ravi's due. Then make one extra cash bill.
3. Settings > **Restore from a backup** > choose a **photo**.
   - [ ] It says "This is not a good Connect2Soft backup file". The extra bill is still there. 📷
4. Settings > **Restore from a backup** > choose the file from Drive. Check the counts > **Restore**. 📷
   - [ ] The last bill number and due match step 2. The extra bill is gone, as the warning said.
5. New-phone test: uninstall the app, install it again from `https://connect2soft.com/app/` and restore the same file.
   - [ ] Bills, due and prices are all back.

## 6. Owner PIN, recovery code and cancelling a bill

1. Settings > **Set PIN**. Write the recovery code on paper.
2. - [ ] Settings and Analytics ask for the PIN. Billing, Prices, Credit and Day-end do not.
3. - [ ] A wrong PIN is refused. After 5 wrong tries it says to wait 1 minute. After a minute the right PIN works.
4. Make a cash bill of ₹30, then Day-end > tap it > **Cancel this bill** > PIN > confirm.
   - [ ] Sales and cash go down by ₹30, and the bill stays in the list as CANCELLED. 📷
5. Analytics > **Forgot the PIN?** > type the recovery code.
   - [ ] It opens, and the old PIN no longer exists. Set a new PIN and write down the **new** code.

## Before the first shop

- [ ] The signing key is in two safe places, and `npm run check:key -- <backup folder>` says OK for each copy.
      Steps: [ANDROID_RELEASE.md](ANDROID_RELEASE.md).
- [ ] `npm run check:website` says "All good".
- [ ] Uninstall and reinstall the app, or use the shop's own phone, so that no test bills remain.
- [ ] With the owner: real prices, shop name, UPI ID, PIN, recovery code on paper, and a first backup to the owner's own Drive.
- [ ] The owner keeps the paper book for the first two weeks.
- [ ] Start the log: [PILOT_FEEDBACK.md](PILOT_FEEDBACK.md).
