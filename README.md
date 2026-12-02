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

The scanner estimates bone-pressed erect length from two facial ratios, height, and the country reference. The refit uses 54 point readings with 2 cm subtracted from objects 1–22. Nested leave-one-out validation on those adjusted readings gave 2.04 cm RMSE and 1.52 cm mean absolute error. A separate fit using objects 1–49 gave 2.43 cm RMSE on the five retained objects from 50–58. These results use workbook landmarks. See [the estimator](src/estimator.mjs) for the formula.
