# Pilot test on a real Android phone

Use test data only. Take a screenshot at each 📷. Printing is a preview on screen; no real printer is supported yet.

## Before any shop installs the app

- [ ] `~/muse-billing-signing/` (key **and** password file) is backed up in two safe places. See [ANDROID_RELEASE.md](ANDROID_RELEASE.md).
      Losing it means installed shops can never be updated.
- [ ] All tests below pass on a real phone.

## 1. Update from 1.0.0 to 1.1.0

1. Uninstall any older copy, then install `website/app/downloads/connect2soft-billing-1.0.0.apk`: with USB debugging on, run
   `~/Library/Android/sdk/platform-tools/adb install website/app/downloads/connect2soft-billing-1.0.0.apk`
2. Make data in 1.0.0: one cash bill, one credit bill for a new customer, collect part of the credit, change one price.
   Note the customer's due, the last bill number and the day's sales. 📷 Credit, Day-end
3. Upload to the website `/app/` folder: `downloads/connect2soft-billing-1.1.0.apk`, `index.html`, `logo.svg`, then `version.json` last.
4. On the phone's browser open `https://connect2soft.com/app/version.json`. It must show `"latestVersionCode": 2`.
5. Close the app completely and open it with internet on. "New update available" appears. 📷
6. Tap **Later**: billing works. Close and open again, then tap **Update**.
7. If asked, turn on **Allow from this source**, go back and tap **Try again**. If Play Protect asks, tap **Scan app**. 📷
8. Tap **Update** in Android's installer, then open the app.
9. Settings shows version **1.1.0 (2)**. Due, bill count, sales and the changed price match step 2, and the next bill continues the numbers. 📷

Without the website, steps 3 to 8 can be replaced by
`~/Library/Android/sdk/platform-tools/adb install -r website/app/downloads/connect2soft-billing-1.1.0.apk`.
That proves the data survives, but not the popup.

## 2. ₹-amount billing

1. Billing > Tomato (₹30/kg) > **₹ Amount** > **₹50**. It shows **Weigh: 1.667 kg**. 📷
2. Tap **Add ₹50**. The line and the total are exactly ₹50.
3. Try ₹20 and a typed amount such as 35. For another price: kilograms = amount ÷ price.
4. Items sold by piece or bunch have no ₹ Amount choice.

## 3. Walk-in customer

1. Add any item > Pay > Cash > Save bill, without choosing a customer. It saves. Repeat with UPI and with Split.
2. Only **Credit** asks for a customer.

## 4. UPI QR

1. Settings > UPI ID > type the shop's real UPI ID > Save.
2. Make a ₹1 bill: any vegetable by kg > ₹ Amount > 1. Pay > **UPI**. A QR appears. 📷
3. Scan it with GPay, PhonePe or Paytm on **another** phone. Check the shop name and ₹1, pay, and check that the money arrives.
4. Save the bill. The bill preview shows the same QR. 📷 A cash bill has no QR.

## 5. Backup and restore

1. Settings > **Save a backup** > choose your own Google Drive or email. 📷 Check that the file is really there.
2. Note the dues and the last bill number, then make one extra bill.
3. Settings > **Restore from a backup** > pick the file. Compare the two rows of counts > **Restore**. 📷
4. The dues and last bill number match step 2, and the extra bill is gone, as the warning said.
5. New-phone test: install the app on a second phone, or uninstall and reinstall, restore the same file and compare again.
6. Pick a photo instead of a backup: the app refuses it and nothing changes.

## 6. Owner PIN and cancelling a bill

1. Settings > **Set PIN**. Write the recovery code on paper.
2. Settings and Analytics now ask for the PIN. Billing, Prices, Credit and Day-end do not. 📷
3. Five wrong PINs lock it for one minute.
4. Day-end > tap today's bill > **Cancel this bill** > PIN > confirm. Sales and cash go down, and the bill stays listed as CANCELLED. 📷
5. **Forgot the PIN?** with the recovery code opens the screen and removes the old PIN. Set a new one.
