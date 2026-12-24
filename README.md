# QEC Auto Filler

## Overview
The QEC Auto Filler is a Chrome extension designed specifically for students at Air University. It automates the repetitive and time consuming process of filling out Quality Enhancement Cell (QEC) course evaluation forms.

## The Problem It Solves
Typically, students evaluate their courses by assigning a similar default grade to most teachers, but they may want to adjust grades and comments for specific instructors. Filling out these forms manually for every subject takes a significant amount of time. 

This extension was created to automate the tedious parts of this process while keeping the authenticity of your feedback intact. It allows you to set a global default answer for all questions and define specific exceptions for certain teachers, subjects, or individual questions.

## Purpose
The primary purpose of this tool is to save students valuable time during the evaluation period. By automating repetitive clicks and inputs, students can focus their time on providing genuine, customized feedback where it matters most, without the friction of endless manual form filling.

## How to Download and Install
Since this is a custom built extension, it is not available on the Chrome Web Store. You will need to download and install it manually as an "unpacked" extension.

1. Download `qec-auto-filler.zip` from the [latest release](https://github.com/AhmaadKaleeem/qec_au/releases/latest).
2. Extract the zip to a folder you will keep. The browser needs this folder while the extension is installed.
3. Open your browser (Google Chrome, Microsoft Edge, Brave, etc.).
4. Navigate to the extensions page:
   * **Chrome**: Type `chrome://extensions/` in the address bar.
   * **Edge**: Type `edge://extensions/` in the address bar.
5. Enable **"Developer mode"** (usually a toggle in the top right corner of the extensions page).
6. Click on the **"Load unpacked"** button.
7. Select the folder containing the extension files (the folder that contains the `manifest.json` file).
8. The extension is now installed and will appear in your browser toolbar.

## How to Use: Full Roadmap
Follow these steps to efficiently evaluate your courses:

1. **Pin the Extension**: For easy access, click the puzzle piece icon in your browser toolbar and pin the QEC Auto Filler.
2. **Open the Extension**: Click the QEC Auto Filler icon to open the configuration popup.
3. **Set Your Default Answer**: Select the grade you want to give to the majority of your teachers (e.g., "Agree"). You can also leave a default comment that will be automatically generated and applied.
4. **Add Exceptions (Optional)**: If you want to give a different grade or comment to a specific teacher or subject, use the "Exceptions" section. 
   * Select whether to match by Teacher Name, Subject, or Question Text.
   * Enter the text to match (e.g., "Dr. Smith").
   * Choose the specific answer and comment for this exception.
   * Click "Add" to save the rule.
5. **Start Filling**: Log in to the Air University QEC portal and navigate to the evaluation section.
6. **Activate Autonomous Mode**: Open the extension popup and click the "Start Filling" button. The extension will automatically loop through all subjects, apply your defaults and exceptions, and submit the forms.
7. **Pause or Stop**: You can open the popup at any time to pause or completely stop the autonomous filling process if needed.

## Usage count
The extension sends one random ID to the developer's counter the first time you open the popup. The counter stores only this ID. It does not receive your answers, comments, account details or portal pages. The hosting provider (Cloudflare) handles standard connection data such as IP addresses.

## License
This project is provided "as is" for educational purposes. Feel free to use and modify it for your personal needs. 

***

**Developed by Ahmad Kaleem Bhatti BSCSeve-F-24-A**
