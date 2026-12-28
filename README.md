# Chirpy

Chirpy is a little social network where birds share updates, collect likes, and occasionally find a bagel. On iOS, Android and the web, you join the flock as Pip Sparrow (`@crumbclub`), the shared demo profile.

<table>
  <tr>
    <th align="center">iOS</th>
    <th align="center">Android</th>
  </tr>
  <tr>
    <td align="center"><img src="docs/Images/feed.png" alt="Chirpy on iOS: the Home feed with bird posts and photos" height="560"></td>
    <td align="center"><img src="docs/Images/android-feed.png" alt="Chirpy on Android: the Home feed with bird posts and photos" height="560"></td>
  </tr>
  <tr>
    <th colspan="2">Web</th>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/Images/web-feed.png" alt="Chirpy in a desktop browser with the Home feed, sidebar and Post button" width="800"></td>
  </tr>
</table>

Browse the flock’s photos, search posts for your favorite crumbs, or refresh the feed to see what’s new. As Pip, you can like a post, write a text update, and delete your own posts.

The SwiftUI, Jetpack Compose and React clients share a Supabase backend. Post from your phone, then refresh Home in the browser to see your update.

## Try Chirpy

Each client needs the Chirpy API key for its backend. The web server keeps that key out of the browser.

- [Run on Android](https://github.com/samyanez94/Chirpy/wiki/Development#run-android)
- [Run on iOS](https://github.com/samyanez94/Chirpy/wiki/Development#run-ios)
- [Run the web preview](https://github.com/samyanez94/Chirpy/wiki/Web) with Node.js 26 and npm

Hosting a preview? [Restrict access to the app and its API](docs/Web-Release.md#hosting-decision). Everyone with access can post and delete as Pip.

For a closer look at the features, how the clients handle feed updates, or how to run your own backend, visit the [Chirpy Wiki](https://github.com/samyanez94/Chirpy/wiki).

## License

Chirpy is licensed under the [MIT License](LICENSE).
