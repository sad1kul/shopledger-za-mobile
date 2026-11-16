import { StyleSheet, Text, View } from "react-native";
import { colors, spacing } from "@/src/constants/theme";
type PocketPosLogoProps = { compact?: boolean };
export const PocketPosLogo = ({ compact = false }: PocketPosLogoProps) => (<View style={styles.row}><Text style={styles.mark}>SL</Text>{!compact && <Text style={styles.wordmark}>ShopLedger ZA</Text>}</View>);
const styles = StyleSheet.create({row:{alignItems:"center",flexDirection:"row",gap:spacing.sm},mark:{color:colors.text,fontSize:23,fontWeight:"900"},wordmark:{color:colors.text,fontSize:22,fontWeight:"800"}});
