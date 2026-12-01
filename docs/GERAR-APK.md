# Como Gerar APK do WorkHub para Android

## Opção 1: PWABuilder (Recomendado - mais simples)

1. Acesse https://www.pwabuilder.com/
2. Digite a URL do seu site: `https://seu-dominio.vercel.app`
3. Clique em "Start"
4. Aguarde a análise do PWA
5. Clique em "Package for stores"
6. Selecione "Android"
7. Configure:
   - **Package ID:** `com.workhub.app`
   - **App name:** `WorkHub`
   - **Launcher name:** `WorkHub`
   - **Version:** `1.0.0`
   - **Version code:** `1`
8. Clique em "Generate"
9. Baixe o APK gerado

## Opção 2: Bubblewrap CLI (local)

### Pré-requisitos:
- Node.js 18+
- JDK 17 (não 25!)
- Android SDK (build-tools, platform-tools)

### Instalar JDK 17:
```bash
# Ubuntu/Debian
sudo apt install openjdk-17-jdk

# Fedora
sudo dnf install java-17-openjdk-devel
```

### Configurar Android SDK:
```bash
export ANDROID_HOME=$HOME/Android/Sdk
export PATH=$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH
```

### Gerar APK:
```bash
# Instalar Bubblewrap
npm install -g @bubblewrap/cli

# Inicializar projeto TWA
mkdir workhub-apk && cd workhub-apk
bubblewrap init --manifest https://seu-dominio.vercel.app/manifest.json

# Responder aos prompts:
# - JDK path: /usr/lib/jvm/java-17-openjdk
# - Android SDK path: ~/Android/Sdk
# - Keystore: criar nova (anotar senha!)

# Gerar APK
bubblewrap build

# O APK estará em: ./app-release-signed.apk
```

## Opção 3: Capacitor (mais controle nativo)

```bash
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init WorkHub com.workhub.app --web-dir=.next
npx cap add android
npx cap sync
npx cap open android
# No Android Studio: Build > Build APK
```

## Requisitos do PWA (já implementados)
- ✅ manifest.json com name, icons, display, theme_color
- ✅ Service worker (sw.js) com cache offline
- ✅ Página offline (/offline)
- ✅ PWA registration no layout
- ✅ Viewport configurado
- ✅ Apple web app meta tags

## Notas
- O APK gerado via TWA (Trusted Web Activity) abre o site em um WebView fullscreen sem barra de navegador
- Para publicar na Google Play Store, é necessário assinar o APK com uma keystore
- O Bubblewrap gera automaticamente uma keystore na primeira execução
- Guarde a keystore e a senha em local seguro (necessária para atualizações)