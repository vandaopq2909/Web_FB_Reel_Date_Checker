/**
 * Realistic sample Facebook Reel HTML source for quick user testing.
 * Contains:
 * - Reel ID: 1065177128093176
 * - post_context.publish_time: 1707313751 (07/02/2024 20:49:11 GMT+7)
 * - creation_time: 1707313757 (07/02/2024 20:49:17 GMT+7)
 */
export const SAMPLE_REEL_SOURCE = `<!DOCTYPE html>
<html lang="vi" id="facebook">
<head>
  <meta charset="utf-8" />
  <meta property="og:url" content="https://www.facebook.com/reel/1065177128093176/" />
  <meta property="og:type" content="video.other" />
  <title>Facebook Reel — Dữ liệu mẫu</title>
</head>
<body>
  <script type="application/json" data-sjs>
    {
      "require": [
        [
          "ScheduledServerJS",
          "handle",
          null,
          [
            {
              "__bbox": {
                "result": {
                  "data": {
                    "video": {
                      "id": "1065177128093176",
                      "reel_id": "1065177128093176",
                      "creation_time": 1707313757,
                      "post_context": {
                        "publish_time": 1707313751
                      }
                    }
                  }
                }
              }
            }
          ]
        ]
      ]
    }
  </script>
</body>
</html>`;
