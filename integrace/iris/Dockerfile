# Dosyta · InterSystems IRIS for Health Community s FHIR serverem.
# Postup podle šablony intersystems-community/iris-fhir-template (FHIR namespace, endpoint, předkonfigurovaná
# autentizace _SYSTEM/SYS), zjednodušený: bez ukázkových pacientů Synthea, bez ZPM, s druhým endpointem R5
# a s odemčením výchozích hesel už při sestavení (ověřeno s IRIS for Health 2026.1.0.235.2com).
#   /fhir/r4  FHIR R4 4.0.1 (Patient, Encounter, Observation): tohle čte „NIS“
#   /fhir/r5  FHIR R5 5.0.0 (Patient, NutritionIntake): cílový zdroj pro příjem stravy
# Spouští se přes ../spust-iris.sh (docker compose up --build).
# Image připnutý na digest, se kterým je to ověřené (IRIS for Health Community 2026.1.0.235.2com, 29. 11. 2026),
# aby sestavení bylo opakovatelné. Novější verze: docker compose build --build-arg IMAGE=intersystemsdc/irishealth-community:latest
ARG IMAGE=intersystemsdc/irishealth-community@sha256:833e0f08c78576ea258429e499955f14c477153da64758161cb9e2ddcd6a3677
FROM $IMAGE

WORKDIR /home/irisowner/dosyta
COPY --chown=${ISC_PACKAGE_MGRUSER}:${ISC_PACKAGE_IRISGROUP} merge.cpf instalace.script ./

# Instalace FHIR serveru při sestavení image: IRIS se spustí, vytvoří namespace FHIRSERVER a oba endpointy, zastaví se.
RUN iris start IRIS \
 && iris merge IRIS merge.cpf \
 && iris session IRIS < instalace.script \
 && iris stop IRIS quietly

# Vlastní inicializace image po prvním startu (iris-after-start: namespace USER přes Python irissqlcli) v IRIS 2026.1
# padá na „dbapi.connect“, entrypoint pak IRIS zastaví a kontejner se jednou restartuje. Nic z ní nepotřebujeme
# (USER existuje, FHIR jde přes REST), proto ji značkou iris.init označíme jako hotovou.
RUN date > "${ISC_PACKAGE_INSTALLDIR}/iris.init"
