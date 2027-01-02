// Движок карты (maplibre, ~330 КБ сжатый) — отдельным файлом: поиск и список мест на карте работают, пока он грузится.
// Свой код сюда не импортировать: имя файла менялось бы с каждой выкладкой, старое пропадало — и у открытой вкладки карты нет.
import * as maplibregl from "maplibre-gl";

export const { Map, Marker, AttributionControl, addProtocol, setWorkerUrl } = maplibregl;
