# Artius Browser — Türkçe

[Diller](README.md) · [Ekran görüntüleri](../README.md#screenshots) · [Biçimler ve denetimler](reference.md)

Artius Browser, ComfyUI kenar çubuğunda çalışır. Görselleri, videoları, ses dosyalarını, 3B modelleri ve kayıtlı iş akışlarını bulabilir, sonuçları karşılaştırabilir ve dosyaları grafiğe ya da uygulamaya taşıyabilirsiniz.

## Neler yapabilirsiniz

- **Dosya bulma.** Girdi, çıktı ve ek klasörleri liste veya ağaç görünümünde gezinin. Alt klasörleri dahil edebilir, değiştirilme tarihine göre sıralayabilir ve küçük resimlerin altında dosya adlarını gösterebilirsiniz. Ad ve metin araması istemleri ve model adlarını da tarar. Otomatik tarama, sıra çalışmaya devam ederken tamamlanan her üretimin bilinen çıktı dosyalarını ekler.
- **Sonuçları karşılaştırma.** İki görseli kaydırılabilir ayırıcıyla, üç veya dört görseli ızgarada karşılaştırın. İki video için yan yana görünüm veya kaydırılabilir ayırıcı kullanılabilir. Üç ya da dört video ızgarada görünür. Oynatma ve kare kare ilerleme eşzamanlıdır. Yakınlaştırmak için tekerleği kullanın, görünümü kaydırmak için orta düğmeyle sürükleyin.
- **Önizleme ve kare kaydetme.** Uyumlu bir videonun üzerine gelerek sessiz önizleme yapın. Küçük resim menüsünden ilk veya son kareyi, görüntüleyiciden istediğiniz kareyi kaydedin. PNG dosyası çıktı klasöründeki `Images/Extracted-Frames` dizinine yazılır. Ses için dalga biçimi gösterilir, 3B modeller ComfyUI görüntüleyicisinde açılır.
- **Üretim bilgilerini görme.** Olumlu ve olumsuz istemler görüntüleyicinin en üstündedir. Artius, ComfyUI meta verilerini ve AUTOMATIC1111 gibi uyumlu biçimleri okur. Çalıştırılan üretim yolunu belirleyebildiğinde ana örnekleyicinin tohumunu ve kullanılan modelleri gösterir. LoRA’lar uygulama sırasına göre ve kayıtlı güç değerleriyle listelenir. Varsa istemleri, parametreleri ve gömülü iş akışını kopyalayabilirsiniz.
- **Dosyaları yeniden kullanma ve düzenleme.** Nodes 2.0’da dosyaları grafiğe ya da uyumlu düğümlere, uygulama modunda ise uyumlu girişlere sürükleyin. Galeriden veya görüntüleyiciden favorilere ekleyin, seçimi indirin, istemleri metin ya da ZIP olarak dışa aktarın ve tam dosya yollarını kopyalayın. Çöp kutusuna taşımadan önce onay istenir.
- **İş akışlarını açma.** Mevcut profilin kayıtlı iş akışlarını klasöre göre sıralayın. Açık iş akışları filtresi, ComfyUI’da sekmesi açık olanları gösterir. Kartı tıklayarak iş akışını açın veya sekmesine geçin. Önizlemesi olmayan iş akışları için kapak üretilir ve önbelleğe alınır.
- **Kenar çubuğunu kişiselleştirme.** Tema ve dil varsayılan olarak ComfyUI’ı izler. Artius Browser ayarlarından bunları değiştirebilir, vurgu rengini seçebilir ve araç çubuğunda hangi denetimlerin görüneceğini belirleyebilirsiniz. ComfyUI kısayol ayarlarından tarayıcıyı açmak için bir tuş atayabilirsiniz.

## Kurulum ve açılış

ComfyUI Manager’da **Timesaver Artius Browser** adını arayın ya da [elle kurulum adımlarını](../README.md#install) izleyin. ComfyUI’ı yeniden başlatın, sayfayı yenileyin ve kenar çubuğundan **Browser**’ı açın. FFmpeg ve ffprobe ek meta veriler, ses dalga biçimleri ve dönüştürme sağlar. Tarayıcı videoyu oynatabiliyorsa FFmpeg olmadan da kare kaydedilebilir.

## Bir dosya görünmüyorsa

Otomatik taramayı, seçili klasörü ve açık filtreleri kontrol edip dosya listesini yenileyin. Bir klasörün okunamadığı bildirilirse erişim izinlerini kontrol edin. Sorun sürerse [tanılama adımlarına](reference.md#diagnostics) bakın.
