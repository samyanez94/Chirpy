# Chirpy

Chirpy is a little social network where birds share updates, collect likes, and occasionally find a bagel. On both iOS and Android, you join the flock as Pip Sparrow (`@crumbclub`), the shared demo profile.

<table>
  <tr>
    <th align="center">iOS</th>
    <th align="center">Android</th>
  </tr>
  <tr>
    <td align="center"><img src="docs/Images/feed.png" alt="Chirpy on iOS: the Home feed with bird posts and photos" height="560"></td>
    <td align="center"><img src="docs/Images/android-feed.png" alt="Chirpy on Android: the Home feed with bird posts and photos" height="560"></td>
  </tr>
</table>

Browse the flock’s photos, search posts for your favorite crumbs, or pull to refresh the feed. As Pip, you can like a post, write a text update, and delete your own posts.

The iOS app uses SwiftUI, and the Android app uses Kotlin and Jetpack Compose. Both connect to the same Supabase backend.

## Try Chirpy

To run either app, you’ll need the Chirpy API key for the backend you’re using. The Wiki covers setup for each platform.

- [Run on Android](https://github.com/samyanez94/Chirpy/wiki/Development#run-android)
- [Run on iOS](https://github.com/samyanez94/Chirpy/wiki/Development#run-ios)
- [Run the web preview (no API key required)](web/README.md)

For a closer look at the features, how the clients handle feed updates, or how to run your own backend, visit the [Chirpy Wiki](https://github.com/samyanez94/Chirpy/wiki).

## License

Chirpy is licensed under the [MIT License](LICENSE).
