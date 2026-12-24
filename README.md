# QEC Auto Filler

QEC Auto Filler is a browser extension for Air University students. It fills and submits your QEC evaluation forms with the answers you choose once.

![How to install QEC Auto Filler](docs/how-to-use.gif)

Videos: [how to install](https://github.com/AhmaadKaleeem/qec_au/raw/main/docs/how-to-use.mp4) and [how it works](https://github.com/AhmaadKaleeem/qec_au/raw/main/docs/how-it-works.mp4).

## What it does

* Fills all three forms: course evaluation, teacher evaluation and online learning.
* Gives every question one answer, A to D.
* Lets you change single questions on each form.
* Lets you rate one teacher or course differently.
* Writes the required comments. You can edit them or pick a ready comment.
* Stops by itself when the portal shows an error or does not save a form.

In a recorded run on the portal, each form took 6 to 7 seconds.

## Install

You need a laptop or PC with Chrome, Edge or Brave, version 111 or later. The extension does not work on a phone.

The extension is not in the Chrome Web Store. Install it by hand.

1. Download `qec-auto-filler.zip` from the [latest release](https://github.com/AhmaadKaleeem/qec_au/releases/latest).
2. Right click the zip and click **Extract All**. Choose a folder that you will keep.
3. Open `chrome://extensions`. In Edge, open `edge://extensions`.
4. Turn on **Developer mode**.
5. Click **Load unpacked** and select the extracted `qec-auto-filler` folder.
6. Click the puzzle icon in the toolbar and pin **QEC Auto Filler**.

Do not delete the folder. The browser needs it while the extension is installed.

## Use

1. Log in to the QEC portal.
2. Open the extension and choose your answer under **Your answer to every question**.
3. Optional. Open a form under **Your three forms** to change a question or a comment.
4. Optional. Add an exception under **Rate a teacher differently**.
5. Click **Fill all forms**.

**Fill all forms submits your evaluations. You cannot undo a submitted form.** Check your answers first.

To check one form before you send it, open the form and click **Fill QEC** on the page. **Fill QEC** fills the form and does not submit it.

Use **Pause** or **Stop** in the popup at any time.

### Exceptions

A changed question turns orange. All other questions keep your main answer.

For one teacher or course, click **Add a teacher or course**. Type part of the name. Choose the answer, the questions or the comments that differ. Click **Save**.

## Your data

The browser stores your answers and comments in extension storage. If browser sync is on, the browser syncs them.

The first time you open the popup, the extension sends one random ID to the developer's usage counter. The counter stores the ID and the date. It does not receive your name, answers, comments or portal pages. The hosting provider, Cloudflare, handles standard connection data such as IP addresses.

## Development

Load the repository folder with **Load unpacked**. Run the tests with Node.js.

```sh
node --test tests/settings.test.js
```

## License

This project is provided "as is" for educational purposes. You can use and change it for your personal needs.

Developed by [Ahmad Kaleem Bhatti](https://www.ahmadkaleem.tech/) (BSCSeve-F-24-A).
