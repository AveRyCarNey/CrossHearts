# Back-Remover

Elimina el fondo de imagenes `.webp` y las exporta como `.png` con transparencia.

## Instalacion

```bash
pip install -r requirements.txt
```

> La primera ejecucion descargara automaticamente el modelo de IA (~170 MB).

## Uso

```bash
python remove_bg.py <ruta_de_la_carpeta>
```

### Ejemplo

```bash
python remove_bg.py C:/Users/Yo/Imagenes/sprites
```

Los PNG resultantes se guardaran en:

```
C:/Users/Yo/Imagenes/sprites/png/
```

## Notas

- Solo procesa archivos `.webp` (no subcarpetas).
- Si la subcarpeta `png` no existe, se crea automaticamente.
- Requiere Python 3.8+.
