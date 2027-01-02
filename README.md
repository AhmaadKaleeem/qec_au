# QEC Auto Filler

[Portfolio](https://www.ahmadkaleem.tech/) | [LinkedIn](https://www.linkedin.com/in/ahmadkaleembhatti/) | [GitHub](https://github.com/AhmaadKaleeem)

QEC Auto Filler fills the QEC evaluation forms of Air University students. You choose your answers once and check each form before it is sent.

There are two versions. Both use the same settings and fill the same forms.

| | Bookmark | Browser extension |
| --- | --- | --- |
| Setup | Drag one button | Download, extract and load a folder |
| Where it opens | On the portal, when you click it | By itself after you sign in, or from the toolbar |
| Get it | [qec.ahmadkaleem.tech](https://qec.ahmadkaleem.tech/) | [Latest release](https://github.com/AhmaadKaleeem/qec_au/releases/latest) |

Use one version, not both. You need a laptop or PC. Neither version works on a phone.

## Thank you

Thank you for **390+ finished runs** and **2,400+ website views** in 7 days, from 26 December 2026 to 1 January 2027. Read [the reviews](https://qec.ahmadkaleem.tech/#reviews) and [what they changed](https://qec.ahmadkaleem.tech/#changes).

## Bookmark

[![How the QEC Auto Filler bookmark works](docs/bookmark.gif)](https://github.com/AhmaadKaleeem/qec_au/raw/main/docs/bookmark.mp4)

[Watch the bookmark video with sound](https://github.com/AhmaadKaleeem/qec_au/raw/main/docs/bookmark.mp4) (32 seconds).

### Use it

1. On your laptop, open [qec.ahmadkaleem.tech](https://qec.ahmadkaleem.tech/).
2. Drag the coral **QEC Auto Filler** button to your bookmarks bar. If you do not see the bar, press `Ctrl` + `Shift` + `B`. In Opera and Opera GX, press `Alt` + `P`, search for “bookmarks bar” and turn on **Show bookmarks bar**.
3. Click the bookmark. It opens the sign-in page of the portal.
4. Sign in with your university account.
5. Click the bookmark again. The panel opens on the student home page and on the QEC page.
6. Choose your rating, then click **Start**.

If you are already signed in and on one of these pages, one click opens the panel. From another website, the first click opens the QEC page. Sign-in loads a new page, and that ends a bookmark, so it needs the second click.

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

1. Sign in to the portal and open **QEC Feedback**. The panel opens by itself in Chrome 127 or later. If it does not open, click the extension in the toolbar.
2. Choose your rating.
3. Click **Start**.

## Fill the forms

Both versions fill all three forms: course evaluation, teacher evaluation and online learning. In a recorded run of an earlier extension version, each form took 6 to 7 seconds.

Choose how to fill them:

* **Check each form** fills one form and waits. Check the ratings, change your remarks, then click **Send and continue**. This is the default.
* **One form only** fills the form that is open and does not submit it. The **Fill QEC** button on the form page does the same.
* **Send all for me** fills and submits every remaining form without a stop.

**You cannot undo a submitted form.** Check your answers first.

* **Filling speed**, in **More options**, is Slow, Normal or Fast.
* **Pause**, **Resume** and **Stop** work during a run.
* The run stops by itself when the portal shows an error or does not save a form.

### Change some answers

Open **More options**, then **Change remarks or single questions**. Choose a form to change a question or a comment. A changed question turns coral. All other questions keep your main answer.

To rate one course or teacher differently, open **More options** and click **Rate one course or teacher differently**. Choose the form: Course, Teacher or Online class. Pick the name from your own list, or click **Enter manually** and type it. Choose the answer, the questions or the comments that differ. Click **Save**. The change applies to one form only. Sign in to the portal first, or the list is empty.

The panel grows while you make this change. To set your own size, drag the corner of the panel or pinch on the touchpad. The panel keeps that size.

## Your data

Your browser stores your answers and comments. If browser sync is on, the browser syncs the settings of the extension.

The first time you open either version, it sends one random ID to the developer's usage counter. The counter stores the ID, the date and the version you opened. It does not receive your name, answers, comments or portal pages.

If you post a review from the tool or on [qec.ahmadkaleem.tech](https://qec.ahmadkaleem.tech/#reviews), the server stores your name, your department, your class and email if you write them, your text, the version you used and the time. The review shows on the page. If you write an email, the server also sends Ahmad the review and that email through Resend, an email service. Your email does not show. Ahmad uses it only to reply to you. It has a different random ID.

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
node --test tests/*.test.*
```

## License

This project is provided "as is" for educational purposes. You can use and change it for your personal needs.

Developed by [Ahmad Kaleem Bhatti](https://www.ahmadkaleem.tech/) (BSCSeve-F-24-A).
Read [how it was built](https://www.ahmadkaleem.tech/case/qec-auto-filler).
