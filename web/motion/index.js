import * as W from './gambar.js';
import cukup from './adegan/cukup.js';
import gagal from './adegan/gagal.js';
import krisis from './adegan/krisis.js';
import kurang from './adegan/kurang.js';
import pilih from './adegan/pilih.js';
import runtuh from './adegan/runtuh.js';
import selamat from './adegan/selamat.js';
import teratasi from './adegan/teratasi.js';
import tujuan from './adegan/tujuan.js';

const ADEGAN = { krisis, pilih, cukup, kurang, tujuan, teratasi, gagal, runtuh, selamat };
export const buat = (id, kit) => ADEGAN[id](kit, W);
export { CARA_MAIN, DAFTAR } from './daftar.js';
