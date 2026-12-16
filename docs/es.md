# Essent

Precios dinámicos de luz y gas de Essent (Países Bajos): tarifa actual y próximas horas

## Instalación

1. En Gladys, abre **Integraciones** y después la tienda de integraciones externas.
2. Busca **Essent** y haz clic en **Instalar**.
3. Espera a que arranque el contenedor: la integración aparece en la lista.

## Configuración

La integración lee los precios dinámicos públicos de Essent (solo Países Bajos, sin cuenta ni clave de API). En la pestaña **Configuración**, elige el precio mostrado: con o sin IVA. El botón **Probar la conexión con Essent** comprueba que el servicio responde.

## Uso

Encontrarás los dispositivos **Essent electricity** y **Essent gas**. Cada uno da el precio actual, el de la próxima hora y el precio mínimo, medio y máximo del día (en euros por kWh o por m³). Se actualizan cada minuto y las tarifas cambian a la hora en punto. Essent publica los precios del día siguiente por la tarde.

## Escenas y paneles

- **Disparador** _Precio horario cambiado_: se activa cuando empieza una nueva tarifa horaria. Filtros: energía y nivel de precio (bajo, medio, alto: posición en el rango del día). Variables: energy, level, price, next_price, unit.
- **Acción** _Actualizar precios de Essent_: obtiene los últimos precios (salidas `electricity_price`, `gas_price`).
- **Acción** _Encontrar la hora más barata_: encuentra la tarifa horaria más barata de las próximas horas (salidas `start`, `hours_from_now`, `price`, `unit`).
- **Widget** _Precios Essent_: precio actual, nivel, hora más barata y curva de las próximas horas para electricidad o gas, con botón de actualización.

## Ayuda

¿Una pregunta o un problema? Pregunta en el [foro de la comunidad de Gladys](https://community.gladysassistant.com) o abre un issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-essent/issues).
