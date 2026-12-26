<p align="center"><img src="docs/banner.png" alt="Al-Motarakem: turns your study backlog into a day-by-day plan before the exam"></p>

<p align="center">
  <a href="https://github.com/xScropy/al-motarakem/releases/latest"><img src="https://img.shields.io/github/v/release/xScropy/al-motarakem?style=flat-square&label=release" alt="Latest release"></a>
  <a href="https://github.com/xScropy/al-motarakem/releases"><img src="https://img.shields.io/github/downloads/xScropy/al-motarakem/total?style=flat-square" alt="Downloads"></a>
  <img src="https://img.shields.io/badge/platform-Windows-444?style=flat-square" alt="Platform: Windows">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-444?style=flat-square" alt="License: MIT"></a>
  <a href="https://github.com/xScropy/al-motarakem"><img src="https://img.shields.io/github/stars/xScropy/al-motarakem?style=flat-square" alt="Stars"></a>
</p>

<p align="center">
  <a href="#install">Download</a> ·
  <a href="#features">Features</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#build-from-source">Build</a> ·
  <a href="README.ar.md">العربية</a>
</p>

# Al-Motarakem · المتراكم

*Motarakem* is the pile of lectures you have not studied yet. Tell the app your exams and your material, and it tells you **which pages to study today**, so the pile is gone before the exam.

## Features

### The plan
- **Which pages, every day.** Subjects with the nearest exam come first, down to the page numbers.
- **Planned at your pace.** Set your hours a day, your days off and how fast you read each subject.
- **A warning in time.** If the hours are not enough, you see how many pages will be left and the least hours a day that would work.

### Your material
- **Files and paper books.** Upload files, or add a printed book by its page numbers.
- **Only the pages you need.** Use several page ranges for one book, such as 20–90 and 120–160.
- If a file's pages cannot be counted, the app tells you and lets you enter them.

### While you study
- Press **Done**, or stop halfway and enter the page you reached. The rest is planned again.
- **Undo** anything you marked by mistake.
- A summary of total, finished and remaining pages, study hours and days to each exam.

### Comfortable to use
- **Light and dark**, following your Windows setting.
- **Arabic and English**, switched with one button.
- Fully offline. If the data file is ever damaged, a copy is kept instead of overwriting it.

## Screenshots

<table>
  <tr>
    <th width="50%">Light</th>
    <th width="50%">Dark</th>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/today.png" alt="Today"><br><sub>Today</sub></td>
    <td width="50%"><img src="docs/screenshots/today-dark.png" alt="Today, dark"><br><sub>Today, dark</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/summary.png" alt="Summary and day-by-day plan"><br><sub>Summary and day-by-day plan</sub></td>
    <td width="50%"><img src="docs/screenshots/summary-dark.png" alt="Summary and day-by-day plan, dark"><br><sub>Summary and day-by-day plan, dark</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/subjects.png" alt="Subjects and material"><br><sub>Subjects and material</sub></td>
    <td width="50%"><img src="docs/screenshots/subjects-dark.png" alt="Subjects and material, dark"><br><sub>Subjects and material, dark</sub></td>
  </tr>
</table>

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/warning.png" alt="A warning when the time is not enough"><br><sub>A warning when the time is not enough</sub></td>
    <td width="50%"><img src="docs/screenshots/settings.png" alt="Settings"><br><sub>Settings</sub></td>
  </tr>
</table>

<p align="center"><sub>Screens show sample data.</sub></p>

## Install

1. Download [al-motarakem-setup-1.0.0.exe](https://github.com/xScropy/al-motarakem/raw/main/installer/al-motarakem-setup-1.0.0.exe) (Windows, about 118 MB).
2. Run it.

The file is not code-signed. If Windows SmartScreen appears, choose **More info**, then **Run anyway**.

## Build from source

You need Node.js.

```bash
npm install
npm start        # run the app
npm test         # planner and page-counting tests
npm run dist     # make the installer in dist/
```

Build from a short folder path such as `C:\dev\al-motarakem`. The installer tool, NSIS, fails on paths longer than 260 characters.

## Contributing

Bug reports and ideas are welcome in [Issues](https://github.com/xScropy/al-motarakem/issues). For code, open a pull request that does one thing and says how you tested it.

If this is useful to you, a star helps other people find it.

## License

[MIT](LICENSE) © xScropy
