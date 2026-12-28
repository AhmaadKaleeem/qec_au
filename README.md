# QEC Auto Filler

[Portfolio](https://www.ahmadkaleem.tech/) | [LinkedIn](https://www.linkedin.com/in/ahmadkaleembhatti/) | [GitHub](https://github.com/AhmaadKaleeem)

QEC Auto Filler fills and submits the QEC evaluation forms of Air University students. You choose your answers once.

There are two versions. Both use the same settings and fill the same forms.

| | Bookmark | Browser extension |
| --- | --- | --- |
| Setup | Drag one button | Download, extract and load a folder |
| Where it opens | On the QEC portal page | From the browser toolbar |
| Get it | [qec.ahmadkaleem.tech](https://qec.ahmadkaleem.tech/) | [Latest release](https://github.com/AhmaadKaleeem/qec_au/releases/latest) |

Use one version, not both. You need a laptop or PC. Neither version works on a phone.

## Bookmark

[![How the QEC Auto Filler bookmark works](docs/bookmark.gif)](https://github.com/AhmaadKaleeem/qec_au/raw/main/docs/bookmark.mp4)

[Watch the bookmark video with sound](https://github.com/AhmaadKaleeem/qec_au/raw/main/docs/bookmark.mp4) (32 seconds).

### Use it

1. On your laptop, open [qec.ahmadkaleem.tech](https://qec.ahmadkaleem.tech/).
2. Drag the blue **QEC Auto Filler** button to your bookmarks bar. If you do not see the bar, press `Ctrl` + `Shift` + `B`. In Opera and Opera GX, press `Alt` + `P`, search for “bookmarks bar” and turn on **Show bookmarks bar**.
3. Click the bookmark. It opens the QEC portal.
4. Log in to the portal.
5. Find the QEC form in the menu on the left side and open it.
6. Click the bookmark again. The panel opens on the page.
7. Choose your answer, then click **Fill all forms**.

You add the bookmark once. One student said the forms were "actually done in under 2 minutes".

To update the bookmark, delete it and drag the button again.

### How it works

The bookmark holds the full program, so there is nothing to install. It runs only when you click it. It adds the panel to the QEC page and fills the forms inside that page. Your browser stores your answers for the portal site.

## Browser extension

[![How to install the QEC Auto Filler extension](docs/how-to-use.gif)](https://github.com/AhmaadKaleeem/qec_au/raw/main/docs/how-to-use.mp4)

Videos: [how to install](https://github.com/AhmaadKaleeem/qec_au/raw/main/docs/how-to-use.mp4) and [how it works](https://github.com/AhmaadKaleeem/qec_au/raw/main/docs/how-it-works.mp4).

### Install it

You need Chrome, Edge or Brave, version 111 or later. The extension is not in the Chrome Web Store. Install it by hand.

1. Download `qec-auto-filler.zip` from the [latest release](https://github.com/AhmaadKaleeem/qec_au/releases/latest).
2. Right-click the zip and click **Extract All**. Choose a folder that you will keep.
3. Open `chrome://extensions`. In Edge, open `edge://extensions`.
4. Turn on **Developer mode**.
5. Click **Load unpacked** and select the extracted `qec-auto-filler` folder.
6. Click the puzzle icon in the toolbar and pin **QEC Auto Filler**.

Do not delete the folder. The browser needs it while the extension is installed.

### Use it

1. Log in to the QEC portal.
2. Find the QEC form in the menu on the left side and open it.
3. Open the extension and choose your answer.
4. Click **Fill all forms**.

## Fill the forms

Both versions fill all three forms: course evaluation, teacher evaluation and online learning. In a recorded run of the extension on the portal, each form took 6 to 7 seconds.

* **Fill all forms** submits every evaluation. **You cannot undo a submitted form.** Check your answers first.
* **Fill QEC** is a button on the form page. It fills the open form and does not submit it.
* **Pause** and **Stop** work at any time.
* The run stops by itself when the portal shows an error or does not save a form.

### Change some answers

Open a form under **Your three forms** to change a question or a comment. A changed question turns yellow. All other questions keep your main answer.

To rate one course or teacher differently, click **Add an exception**. Choose the form: Course, Teacher or Online class. Pick the name from your own list. Choose the answer, the questions or the comments that differ. Click **Save**. An exception applies to one form only. Sign in to the portal first, or the list is empty.

## Your data

Your browser stores your answers and comments. If browser sync is on, the browser syncs the settings of the extension.

The first time you open either version, it sends one random ID to the developer's usage counter. The counter stores the ID, the date and the version you opened. It does not receive your name, answers, comments or portal pages.

If you post a review from the tool or on [qec.ahmadkaleem.tech](https://qec.ahmadkaleem.tech/#reviews), the server stores your name, your department, your class if you write it, your text, the version you used and the time. The review shows on the page. It has a different random ID.

When a run submits your forms and finishes, the tool shows a short review form on the same page. A review is optional. When you type your department there, the server searches its list and does not store that text. The server gives that run a one-time code, which is not linked to the usage ID. A review with an unused code shows the label **Through a live bookmark run** or **Through a live extension run**. The label does not prove the name of the person.

The page [qec.ahmadkaleem.tech](https://qec.ahmadkaleem.tech/) counts visits. Your browser stores the day of your last visit. It tells the server only if the visit is your first, your first that day or a repeat. The server stores daily totals, with no name or ID.

The hosting providers, Cloudflare and GitHub Pages, handle standard connection data such as IP addresses.

## Development

`content/` and `popup/` hold the code of both versions. `bookmark/` holds the page and the code that only the bookmark needs.

To run the extension, load the repository folder with **Load unpacked**. To build the bookmark page into `dist/bookmark`, run:

```sh
node bookmark/build.mjs
```

Run the tests with Node.js:

```sh
node --test tests/settings.test.js
```

## License

This project is provided "as is" for educational purposes. You can use and change it for your personal needs.

Developed by [Ahmad Kaleem Bhatti](https://www.ahmadkaleem.tech/) (BSCSeve-F-24-A).
Read [how it was built](https://www.ahmadkaleem.tech/case/qec-auto-filler).
