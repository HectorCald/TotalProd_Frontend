/**
 * Comparte un archivo descargado mediante la Web Share API en dispositivos móviles,
 * enviando únicamente el archivo y su título sin texto de mensaje adicional.
 */
export const shareDownloadedFile = async ({ blob, fileName, mimeType, title }) => {
    if (!navigator.share) return;

    await new Promise((resolve) => setTimeout(resolve, 300));

    try {
        const file = new File([blob], fileName, {
            type: mimeType,
            lastModified: Date.now()
        });

        await navigator.share({
            files: [file],
            title
        });
    } catch (shareError) {
        if (shareError.name !== 'AbortError') {
            console.log('Error al compartir:', shareError);
        }
    }
};
