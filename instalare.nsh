; Setarea oficială Windows „Performanță ridicată” (placa video dedicată), doar pentru acest joc
!macro customInstall
  WriteRegStr HKCU "Software\Microsoft\DirectX\UserGpuPreferences" "$INSTDIR\${PRODUCT_FILENAME}.exe" "GpuPreference=2;"
!macroend
!macro customUnInstall
  DeleteRegValue HKCU "Software\Microsoft\DirectX\UserGpuPreferences" "$INSTDIR\${PRODUCT_FILENAME}.exe"
!macroend
