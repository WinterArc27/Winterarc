// Wszystkie angielskie teksty w jednym pliku ładowanym dopiero po wybraniu angielskiego (polski start jest lżejszy)
import { EN as EN1, PLURAL_EN, GROUP_EN, EQUIP_EN } from './en';
import { EN2 } from './en2';
import { EN_RESULTS } from './en_results';
import { EN_HOME } from './en_home';
import { EN_CREW } from './en_crew';
import { EN_PROFILE } from './en_profile';

export const EN = { ...EN1, ...EN2, ...EN_RESULTS, ...EN_HOME, ...EN_CREW, ...EN_PROFILE };
export { PLURAL_EN, GROUP_EN, EQUIP_EN };
