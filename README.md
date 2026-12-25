<img src="assets/icon.svg" width="64" height="64" alt="">

# YTAds

YTAds automatically skips sponsor messages that creators include in YouTube videos.
Yellow blocks on the timeline show where each message starts and ends.

YTAds автоматически пропускает рекламу, которую авторы встраивают в ролики на YouTube.
Жёлтые блоки на шкале времени показывают, где начинается и заканчивается каждая рекламная вставка.

[Install in Chrome](#install-a-release-in-chrome) · [Установка в Chrome](#установка-в-chrome)

![Плеер YouTube с четырьмя жёлтыми отметками рекламы на шкале времени и переключателем автопропуска слева от шестерёнки](assets/youtube-player.png)

## Install a release in Chrome

1. Open the [latest YTAds release](https://github.com/noescape00/YouTubeSkipAds/releases/latest).
2. Under **Assets**, download [YTAds.zip](https://github.com/noescape00/YouTubeSkipAds/releases/latest/download/YTAds.zip).
3. Extract the ZIP file to a permanent folder on your computer.
4. In Chrome, open `chrome://extensions` and turn on **Developer mode**.
5. Click **Load unpacked**.
6. Select the extracted `extension` folder. This folder contains `manifest.json`.
7. Reload any open YouTube tabs. Open a video and look for the yellow switch next to the **Settings** gear.

Keep the extracted folder on your computer. Chrome loads YTAds from this folder.
You do not need Node.js or an API key to use YTAds.

To update YTAds, extract the new release to the same location and replace the old files.
On `chrome://extensions`, click **Reload** on the YTAds card. Then reload your YouTube tabs.

## Установка в Chrome

1. Откройте [последний релиз YTAds](https://github.com/noescape00/YouTubeSkipAds/releases/latest).
2. В разделе **Assets** скачайте архив [YTAds.zip](https://github.com/noescape00/YouTubeSkipAds/releases/latest/download/YTAds.zip).
3. Распакуйте архив в папку, где будете хранить расширение.
4. В Chrome откройте `chrome://extensions` и включите **Режим разработчика**.
5. Нажмите **Загрузить распакованное расширение**.
6. Выберите папку `extension` из распакованного архива. В ней должен быть файл `manifest.json`.
7. Обновите открытые вкладки YouTube и запустите видео. Слева от шестерёнки появится жёлтый переключатель.

Не удаляйте папку `extension`. Chrome загружает расширение из неё. Для работы YTAds не нужны Node.js и ключ API.

**Автопропуск** включён по умолчанию. Нажмите на жёлтый переключатель, чтобы его отключить.
Переключатель станет серым, а жёлтые блоки останутся на шкале времени.

YTAds пропускает только те вставки, которые зрители отметили в [SponsorBlock](https://sponsor.ajay.app/).
Рекламу, которую YouTube показывает отдельно, расширение не пропускает.

**Чтобы обновить YTAds**, распакуйте новый архив в ту же папку с заменой файлов.
На странице `chrome://extensions` нажмите значок перезагрузки на карточке YTAds. Затем обновите вкладки YouTube.

## Use the switch

The switch is immediately to the left of the **Settings** gear.

- **Yellow** means that auto-skip is on. This is the initial setting.
- **Gray** means that auto-skip is off. The yellow blocks stay on the timeline.

Click the switch to change the setting. Chrome saves your selection for all YouTube tabs in this profile.
To watch a sponsor message again, turn off auto-skip and move the playhead to the yellow block.
Hold the pointer over the switch to see the segment count or a connection error.

## Coverage and privacy

YTAds uses sponsor times that viewers submit to [SponsorBlock](https://sponsor.ajay.app/).
If a video has no matching reports, YTAds shows no blocks and skips nothing.
It ignores reports if the recorded video length differs by more than two seconds.
It does not skip ads that YouTube plays separately.

YTAds sends the first four hexadecimal characters of the video ID's SHA-256 hash to
the [SponsorBlock API](https://wiki.sponsor.ajay.app/w/API_Docs).
It selects the matching video on your computer. It sends no audio, video, or transcripts.
The only setting YTAds saves is the auto-skip selection.

SponsorBlock data is available under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).
YTAds combines overlapping times and limits the blocks to the length of the video.

## Run the Chrome tests

Use Node.js 22 or later. Run `npm ci` in the project folder.
Set `CHROME_PATH` to the Chrome for Testing executable or run `npx playwright-core install chromium`.
Then run `npm test`. The tests use a temporary profile, a local media track, and sample SponsorBlock responses.
