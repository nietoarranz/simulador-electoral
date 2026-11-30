# Simulador electoral

Aplicación en español para simular el reparto del Congreso en una circunscripción única. El proyecto usa Vue 3, TypeScript, Vite y PrimeVue.

## Ejecutar el proyecto

Con Node.js 22.18 o posterior:

```sh
npm ci
npm run dev
```

`npm test` comprueba los métodos, los empates, la barrera, las coaliciones y los totales. `npm run build` comprueba los tipos y genera la aplicación estática en `dist/`.

## Datos y cálculo

La base conserva las 21 candidaturas del simulador anterior. Sus votos y escaños coinciden con el [escrutinio provisional del 29N publicado por RTVE](https://resultados-elecciones.rtve.es/generales/2026/congreso), que atribuye los datos a Interior. El escrutinio agregado suma 350 escaños y el definitivo queda sin verificar.

Los votos mostrados suman 27.828.361. Los 462.178 votos residuales se mantienen fijos al editar el escenario. Proceden de restar ese subtotal a los 28.290.539 votos válidos provisionales e incluyen 359.232 votos en blanco y 102.946 votos de candidaturas omitidas. En el simulador cuentan para la barrera y quedan fuera del reparto. El texto del simulador anterior mencionaba 419.131 votos residuales.

Las coaliciones suman votos antes de aplicar la barrera. La referencia suma los escaños provisionales de los integrantes. Las coaliciones que cruzan bloques se muestran como Mixto. En caso de empate se prioriza la candidatura con más votos y después el orden de entrada.
