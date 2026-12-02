# The Size Matter

The Size Matter uses MediaPipe to position facial landmarks on a single frontal photo. The photo, landmarks, and estimate are processed in the browser. Use your own face or the face of a consenting adult.

## Run locally

```sh
npm ci
npm run dev
```

Open [the local scanner](http://127.0.0.1:4174/). `npm run build` writes the static app and its assets into `dist/`. `npm test` verifies geometry, hairline detection, and the estimator.

## Measurements and estimate

Review the automatically placed points before confirming them. Use the center of the hairline and the bottom of the chin for face length. The scanner searches for a hairline in the photo and marks an uncertain starting position for review. Brow to base of nose starts at the center between the eyebrows and ends where the base of the nose meets the skin above the upper lip. Nose width spans the outer edges of the nostril wings, and face width spans the widest cheekbone points. For either width, the scanner considers several adjacent landmark pairs.

After confirming the landmarks, choose a country or region and enter height in centimeters. Choose **Unknown** to use the original project’s worldwide reference of 13.58 cm. Download the result as a PNG with the cropped face or without a photo.

The scanner estimates bone-pressed erect length from two facial ratios, height, and the country reference. The country term can add or subtract up to 2 cm. The refit uses 54 point readings with 2 cm subtracted from objects 1–22. On those adjusted readings, leave-one-out RMSE was 1.92 cm and RMSE with whole source groups held out was 2.15 cm. A separate fit using objects 1–49 gave 2.60 cm RMSE on the five retained objects from 50–58. These exploratory comparisons use workbook landmarks. See [the estimator](src/estimator.mjs) for the formula.
