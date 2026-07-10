# 🚀 How to Deploy Friction Media for Free

If you want to share Friction Media with your friends, colleagues, or the world without paying any developer fees, you have two primary options: **GitHub Releases** (easiest, universally free) and the **Microsoft Edge Add-ons Store** (professionally distributed, free).

---

## Step 1: Pack the Extension (Required for all methods)

Before sharing, you need to package the `dist` folder into a `.zip` file.

1. Open your terminal in the `extension/` directory.
2. Run the build command to ensure your code is completely up-to-date:
   ```bash
   npm run build
   ```
3. Locate the `dist` folder inside the `extension` directory.
4. **Compress the `dist` folder**:
   - **Windows**: Right-click the `dist` folder -> Compress to ZIP file (name it `Friction-Media-v1.0.0.zip`).
   - **Mac**: Right-click the `dist` folder -> Compress "dist".

---

## Option A: Distribute via GitHub Releases (100% Free & Fast)

This is the fastest way to let anyone download and install your extension on **Chrome, Edge, Brave, or Arc**.

1. Go to your repository on GitHub: `https://github.com/Ayush1289Kumar/Friction-Media`
2. On the right side of the screen, click on **Releases** (or "Create a new release").
3. Click **Draft a new release**.
4. Create a tag (e.g., `v1.0.0`) and give your release a title (e.g., "Friction Media Launch!").
5. In the **Attach binaries** section at the bottom, upload the `Friction-Media-v1.0.0.zip` file you created in Step 1.
6. Click **Publish release**.

**How your friends install it:**
- They download the `.zip` file from your GitHub Release and unzip it.
- They open their browser and go to their extensions page (e.g., `chrome://extensions/` or `edge://extensions/`).
- They enable **Developer mode**.
- They click **Load unpacked** and select the unzipped folder.

---

## Option B: Microsoft Edge Add-ons Store (100% Free, Professional)

Unlike the Google Chrome Web Store (which charges a $5 registration fee), **Microsoft allows developers to publish Edge extensions completely for free!** Because Edge is built on Chromium, your extension will work perfectly.

1. Go to the [Microsoft Partner Center](https://partner.microsoft.com/en-us/dashboard/registration) and sign in with a Microsoft account.
2. Register as a developer (it's completely free).
3. Navigate to the **Edge Add-ons** section.
4. Click **Create new extension**.
5. Upload the `Friction-Media-v1.0.0.zip` file.
6. Fill out the store listing details (Name, Description, Logo, Screenshots).
7. Submit for review! It usually takes 24-48 hours. Once approved, anyone can install it with 1-click from the Edge Add-ons store.

---

## Option C: Chrome Web Store ($5 One-time Fee)

If you eventually want the 1-click install experience for Google Chrome users:

1. Go to the [Chrome Developer Dashboard](https://chrome.google.com/webstore/devconsole).
2. Pay the one-time $5 developer registration fee.
3. Click **New Item** and upload your `Friction-Media-v1.0.0.zip`.
4. Fill out the descriptions and upload your shiny new shield logo.
5. Submit for review!
