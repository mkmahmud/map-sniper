# Maps Lead Sniper (Personal Use)

Fast, lightweight Chrome Extension that scrapes Google Maps results into a live sidebar and exports CSV.

## Build

```bash
npm run build
```

The output is written to `dist/`.

## Load in Chrome

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select the `dist/` folder.

## Use

1. Go to Google Maps and search for businesses.
2. Click **Start Scraping** in the right sidebar.
3. Let it finish, then **Export CSV**.

## CSV Fields

- business_name
- phone
- website
- email
- category
- address
- maps_url
