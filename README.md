# DeleteX

Kendi X gönderi ve yanıtlarınızı kelime ve tarih aralığına göre bulup önizledikten sonra toplu olarak silen yerel Chrome eklentisi. Geliştirici hesabı gerektirmez. X'in web uygulamasındaki dahili silme isteğini kullanır; X bu isteği değiştirdiğinde eklenti güncelleme gerektirebilir. Bu tür API dışı otomasyon X'in kurallarına aykırı olabilir ve hesabınız için risk taşır.

## Kurulum

1. Chrome'da `chrome://extensions` sayfasını açın.
2. **Geliştirici modu** seçeneğini açın.
3. **Paketlenmemiş öğe yükle** ile bu klasörü seçin.
4. X hesabınıza giriş yapın ve kendi profilinize gidin. Chrome araç çubuğundaki eklenti simgesine tıklayın.

Dosyaları güncellediyseniz `chrome://extensions` sayfasında eklentinin **Yeniden yükle** düğmesine, ardından açık X sekmesinde **Yenile** düğmesine basın.

## Kullanım

- **Açık profil sekmesini tara:** Kendi profilinizin **Gönderiler** sekmesinde tarama yapın; yanıtlar için **Yanıtlar** sekmesine geçip tekrar tarayın. İki sekmeden bulunan kayıtlar aynı panelde birikir. X'in zaman çizelgesi eski kayıtları göstermeyebilir.
- Açık profil sekmesi henüz taranmadıysa **Önizle** düğmesi taramayı otomatik başlatır.
- Başlangıç ve bitiş tarihi girildiğinde tarayıcı yeni gönderileri geçerek seçilen aralığı toplar; başlangıç tarihinden eski gönderilere ulaşınca durur. Tarihler dahilidir ve tarayıcınızın yerel saat dilimine göre karşılaştırılır.
- **Arşiv yükle:** X'in indirdiğiniz arşivindeki `data/tweets.js` veya `tweets-part*.js` dosyasını seçin. Arşivdeki yanıtlar da okunur ve yanıt olarak işaretlenir. Dosya tarayıcınızda okunur; bir sunucuya yüklenmez.
- **Silinecek tür:** Yalnızca gönderiler, yalnızca yanıtlar veya her ikisini seçin.
- Kelimeleri her satıra bir tane yazın. Eşleşme büyük/küçük harfe duyarsızdır; herhangi bir kelimenin geçmesi yeterlidir. Boş bırakmak tüm gönderileri kapsar.
- **Önizle** ile listeyi inceleyin. **Sil** düğmesi yalnızca önizlemeden sonra etkinleşir. Önce X arşivinizi yedek olarak saklayın; silme geri alınamaz.

İşlem sırasında X sekmesini açık tutun. **Durdur** düğmesi yeni silme isteklerini keser. Hız sınırında işlem durur; kalan gönderiler için daha sonra yeniden önizleme yapabilirsiniz.
